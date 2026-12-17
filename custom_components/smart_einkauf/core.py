"""Smart Einkauf – Kern der Integration (Speicher, Websocket, Dienste, Fotos)."""
from __future__ import annotations

import base64
import inspect
import logging
import re
import time
import uuid
from datetime import timedelta
from pathlib import Path
from typing import Any, Callable

import voluptuous as vol

from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store

from .const import (APP_FILES, APP_URL, CARD_URL, CONF_INBOX, DOMAIN, EVENT_CHANGED, EVENT_UNKNOWN,
                    STORAGE_KEY, STORAGE_VERSION, VERSION)
from .inbox import Inbox
from .logic import UNITS, ShoppingData

_LOGGER = logging.getLogger(__name__)

# Operationen, die die Karte per Websocket ausführen darf
ALLOWED_OPS = {
    "add_store", "rename_store", "move_store", "set_store_order", "delete_store",
    "create_item", "update_item", "set_icon", "delete_item", "merge_items",
    "add_to_list", "set_amounts", "remove_from_list", "restore_entry",
    "check", "undo_check", "resolve_resort", "clear_list", "set_settings", "review_start", "review_save",
    "finish_shopping", "set_cost_transfer",
}
KOSTEN_DOMAIN = "kosten"          # optionale, separate Integration für die Kostenteilung (nicht Teil dieses Pakets)
PLATFORMS = ["todo"]              # To-do-Liste „Einkaufsliste“ für Sprachbefehle über Assist


class Manager:
    """Verbindet die Logik mit Speicher, Websocket und Ereignissen."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.data = ShoppingData()
        self._listeners: list[Callable[[dict], None]] = []

    async def async_load(self) -> None:
        stored = await self.store.async_load()
        self.data = ShoppingData(stored) if stored else ShoppingData()
        if not stored:
            await self.store.async_save(self.data.data)

    def snapshot(self) -> dict:
        snap = self.data.snapshot()
        kosten = self.hass.data.get(KOSTEN_DOMAIN, {}).get("manager")
        if kosten is not None:            # nur wenn die Kosten-Integration installiert ist
            snap["kosten"] = kosten.public()
        return snap

    @callback
    def broadcast(self) -> None:
        snap = self.snapshot()
        for listener in list(self._listeners):
            listener(snap)

    @callback
    def changed(self) -> None:
        self.store.async_delay_save(lambda: self.data.data, 1)
        snap = self.snapshot()
        for listener in list(self._listeners):
            listener(snap)
        self.hass.bus.async_fire(EVENT_CHANGED, {"offen": len(self.data.data["list"])})

    @callback
    def subscribe(self, listener: Callable[[dict], None]) -> Callable[[], None]:
        self._listeners.append(listener)

        def unsub() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)
        return unsub

    @callback
    def run_op(self, op: str, payload: dict[str, Any], op_id: str | None) -> Any:
        if op not in ALLOWED_OPS:
            raise ValueError(f"Unbekannte Operation: {op}")
        if self.data.seen_op(op_id):
            return None
        func = getattr(self.data, op)
        params = inspect.signature(func).parameters
        result = func(**{k: v for k, v in payload.items() if k in params})
        self.changed()
        return result

    @callback
    def add_by_name(self, name: str, qty: float | None, unit: str | None,
                    source: str | None) -> tuple[str, bool]:
        iid = self.data.find_by_name(name)
        created = iid is None
        if created:
            iid = self.data.create_item(name, [], unit or "Stück", pending=True)
        self.data.add_to_list(iid, qty, unit, source)
        return iid, created or self.data.item(iid).get("pending", False)


def _mgr(hass: HomeAssistant) -> Manager:
    return hass.data[DOMAIN]["manager"]


# ----------------------------------------------------------------- websocket
@websocket_api.websocket_command({vol.Required("type"): "smart_einkauf/subscribe"})
@callback
def ws_subscribe(hass: HomeAssistant, connection, msg: dict) -> None:
    mgr = _mgr(hass)

    @callback
    def forward(snap: dict) -> None:
        connection.send_message(websocket_api.event_message(msg["id"], snap))

    connection.subscriptions[msg["id"]] = mgr.subscribe(forward)
    connection.send_result(msg["id"])
    forward(mgr.snapshot())


@websocket_api.websocket_command({
    vol.Required("type"): "smart_einkauf/op",
    vol.Required("op"): str,
    vol.Optional("data", default={}): dict,
    vol.Optional("op_id"): vol.Any(str, None),
})
@callback
def ws_op(hass: HomeAssistant, connection, msg: dict) -> None:
    try:
        data = dict(msg["data"])
        if msg["op"] == "set_settings":   # Einstellungen gehören zum angemeldeten HA-Benutzer
            data["user_id"] = connection.user.id if connection.user else None
        mgr = _mgr(hass)
        result = mgr.run_op(msg["op"], data, msg.get("op_id"))
        if msg["op"] == "finish_shopping" and (data.get("amount") or data.get("other_private")):
            kosten = hass.data.get(KOSTEN_DOMAIN, {}).get("manager")
            if kosten is not None:        # Beträge an die Kosten-Integration übergeben
                _transfer_costs(mgr, kosten, data, msg.get("op_id"), connection.user.id if connection.user else None)
    except (KeyError, ValueError, TypeError) as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    connection.send_result(msg["id"], {"result": result})


def _transfer_costs(mgr: Manager, kosten: Any, data: dict, op_id: str | None, user_id: str | None) -> None:
    """„Einkauf fertig“: geteilter Rest je zur Hälfte, Privates der anderen Person ganz."""
    store = mgr.data.store(data["store_id"])["name"]
    payer = data.get("payer") if data.get("payer") in ("a", "b") else "a"
    other = "b" if payer == "a" else "a"
    euro = lambda v: f"{float(v):.2f} €".replace(".", ",")
    common = {"payer": payer, "date": data.get("date"), "kind": "einkauf", "user_id": user_id}
    if float(data.get("amount") or 0) > 0:
        title = store + (f" (ohne {euro(data['private'])} privat)" if data.get("private") else "")
        kosten.add_expense(amount=data["amount"], split="half", title=title, entry_id=op_id, **common)
    if float(data.get("other_private") or 0) > 0:
        name = next((p["name"] for p in kosten.public()["people"] if p["id"] == other), "")
        kosten.add_expense(amount=data["other_private"], split=other, title=f"{store} – nur für {name}",
                           entry_id=f"{op_id}-p" if op_id else None, **common)


@websocket_api.websocket_command({vol.Required("type"): "smart_einkauf/icons"})
@callback
def ws_icons(hass: HomeAssistant, connection, msg: dict) -> None:
    d = _mgr(hass).data.data
    connection.send_result(msg["id"], {"icons": d["icons"], "icon_rev": d["icon_rev"]})


# --------------------------------------------------------------------- Fotos
# Fotos liegen als JPEG-Dateien in /config/smart_einkauf_fotos (nicht öffentlich,
# nur über die angemeldete Websocket-Verbindung abrufbar). Ein Foto gehört zu
# einem Listeneintrag und verschwindet mit ihm (nach dem Abhaken mit Verzögerung,
# damit „Rückgängig“ noch funktioniert).
PHOTO_DIR = "smart_einkauf_fotos"
PHOTO_ID_RE = re.compile(r"^[a-f0-9]{32}$")
MAX_PHOTO_BYTES = 1_500_000
PHOTO_GRACE_SECONDS = 15 * 60


def _photo_path(hass: HomeAssistant, photo_id: str) -> Path:
    return Path(hass.config.path(PHOTO_DIR)) / f"{photo_id}.jpg"


def _referenced_photos(data: dict) -> set[str]:
    refs = {e.get("photo") for e in data["list"].values()}
    refs |= {r.get("entry", {}).get("photo") for r in data.get("recent", {}).values()}
    refs |= {it.get("photo") for it in data["items"].values()}   # dauerhafte Artikelbilder
    return {p for p in refs if p}


def _cleanup_photos(folder: str, keep: set[str]) -> int:
    path = Path(folder)
    if not path.is_dir():
        return 0
    removed = 0
    now = time.time()
    for f in path.glob("*.jpg"):
        if f.stem not in keep and now - f.stat().st_mtime > PHOTO_GRACE_SECONDS:
            f.unlink(missing_ok=True)
            removed += 1
    return removed


@websocket_api.websocket_command({
    vol.Required("type"): "smart_einkauf/photo_set",
    vol.Required("item_id"): str,
    vol.Optional("data"): vol.Any(str, None),
    vol.Optional("target", default="entry"): vol.In(["entry", "item"]),
})
@websocket_api.async_response
async def ws_photo_set(hass: HomeAssistant, connection, msg: dict) -> None:
    """Foto zu einem Listeneintrag speichern (data = JPEG als Base64) oder entfernen (data leer)."""
    mgr = _mgr(hass)
    # target "entry": Hinweis-Foto am Listeneintrag (wird nach dem Abhaken gelöscht)
    # target "item":  dauerhaftes Artikelbild (Einstellung „Bilder“)
    pool = mgr.data.data["items"] if msg["target"] == "item" else mgr.data.data["list"]
    if pool.get(msg["item_id"]) is None:
        connection.send_error(msg["id"], "invalid", "Artikel nicht gefunden.")
        return
    raw = msg.get("data")
    photo_id = None
    if raw:
        if "," in raw[:40]:
            raw = raw.split(",", 1)[1]
        try:
            blob = base64.b64decode(raw, validate=True)
        except (ValueError, TypeError):
            connection.send_error(msg["id"], "invalid", "Foto konnte nicht gelesen werden.")
            return
        if len(blob) > MAX_PHOTO_BYTES or not blob.startswith(b"\xff\xd8"):
            connection.send_error(msg["id"], "invalid", "Foto ist zu groß oder kein JPEG.")
            return
        photo_id = uuid.uuid4().hex
        target = _photo_path(hass, photo_id)

        def _write() -> None:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(blob)

        await hass.async_add_executor_job(_write)
    entry = pool.get(msg["item_id"])   # kann sich inzwischen geändert haben
    if entry is None:
        connection.send_error(msg["id"], "invalid", "Artikel steht nicht mehr auf der Liste.")
        return
    if photo_id:
        entry["photo"] = photo_id
    else:
        entry.pop("photo", None)
    mgr.changed()
    connection.send_result(msg["id"], {"photo": photo_id})


@websocket_api.websocket_command({
    vol.Required("type"): "smart_einkauf/photo_get",
    vol.Required("photo_id"): str,
})
@websocket_api.async_response
async def ws_photo_get(hass: HomeAssistant, connection, msg: dict) -> None:
    photo_id = msg["photo_id"]
    if not PHOTO_ID_RE.match(photo_id):
        connection.send_error(msg["id"], "invalid", "Ungültiges Foto.")
        return
    path = _photo_path(hass, photo_id)

    def _read() -> bytes | None:
        return path.read_bytes() if path.is_file() else None

    blob = await hass.async_add_executor_job(_read)
    if blob is None:
        connection.send_error(msg["id"], "not_found", "Foto nicht mehr vorhanden.")
        return
    connection.send_result(msg["id"], {"data": "data:image/jpeg;base64," + base64.b64encode(blob).decode()})


# ------------------------------------------------------------------ services
ITEM_SCHEMA = vol.Any(cv.string, vol.Schema({
    vol.Required("name"): cv.string,
    vol.Optional("quantity"): vol.Coerce(float),
    vol.Optional("unit"): vol.In(UNITS),
}, extra=vol.ALLOW_EXTRA))

SCHEMA_ADD = vol.Schema({
    vol.Required("name"): cv.string,
    vol.Optional("quantity"): vol.Coerce(float),
    vol.Optional("unit"): vol.In(UNITS),
    vol.Optional("source"): cv.string,
})
SCHEMA_IMPORT = vol.Schema({
    vol.Required("items"): vol.All(cv.ensure_list, [ITEM_SCHEMA]),
    vol.Optional("source"): cv.string,
})
SCHEMA_SOURCE = vol.Schema({vol.Required("source"): cv.string})


def _register_services(hass: HomeAssistant) -> None:
    def fire_unknown(names: list[str]) -> None:
        if names:
            hass.bus.async_fire(EVENT_UNKNOWN, {"artikel": names})

    async def add_item(call: ServiceCall) -> None:
        mgr = _mgr(hass)
        _iid, unknown = mgr.add_by_name(call.data["name"], call.data.get("quantity"),
                                        call.data.get("unit"), call.data.get("source"))
        mgr.changed()
        fire_unknown([call.data["name"]] if unknown else [])

    async def import_items(call: ServiceCall) -> None:
        mgr = _mgr(hass)
        unknown = []
        for entry in call.data["items"]:
            if isinstance(entry, str):
                entry = {"name": entry}
            _iid, unk = mgr.add_by_name(entry["name"], entry.get("quantity"),
                                        entry.get("unit"), call.data.get("source"))
            if unk:
                unknown.append(entry["name"])
        mgr.changed()
        fire_unknown(unknown)

    async def remove_source(call: ServiceCall) -> None:
        mgr = _mgr(hass)
        mgr.data.remove_source(call.data["source"])
        mgr.changed()

    async def clear_list(call: ServiceCall) -> None:
        mgr = _mgr(hass)
        mgr.data.clear_list()
        mgr.changed()

    hass.services.async_register(DOMAIN, "add_item", add_item, SCHEMA_ADD)
    hass.services.async_register(DOMAIN, "import_items", import_items, SCHEMA_IMPORT)
    hass.services.async_register(DOMAIN, "remove_source", remove_source, SCHEMA_SOURCE)
    hass.services.async_register(DOMAIN, "clear_list", clear_list)


# --------------------------------------------------------------------- setup
async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    domain_data = hass.data.setdefault(DOMAIN, {})
    mgr = Manager(hass)
    await mgr.async_load()
    domain_data["manager"] = mgr

    if not domain_data.get("registered"):
        websocket_api.async_register_command(hass, ws_subscribe)
        websocket_api.async_register_command(hass, ws_op)
        websocket_api.async_register_command(hass, ws_icons)
        websocket_api.async_register_command(hass, ws_photo_set)
        websocket_api.async_register_command(hass, ws_photo_get)
        app_dir = Path(__file__).parent / "frontend" / "app"
        await hass.http.async_register_static_paths([
            StaticPathConfig(CARD_URL, str(Path(__file__).parent / "frontend" / "smart-einkauf-card.js"), False),
            # eigenständige Offline-App: <server>/smart_einkauf_app/
            StaticPathConfig(APP_URL, str(app_dir / "index.html"), False),
            StaticPathConfig(APP_URL + "index.html", str(app_dir / "index.html"), False),
            *[StaticPathConfig(APP_URL + name, str(app_dir / name), False) for name in APP_FILES],
        ])
        add_extra_js_url(hass, f"{CARD_URL}?v={VERSION}")
        domain_data["registered"] = True

    _register_services(hass)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    # Eingangsliste, z. B. Alexa-Einkaufsliste aus „Alexa Devices“ (Optionen der Integration)
    inbox_entity = entry.options.get(CONF_INBOX)
    if inbox_entity:
        entry.async_on_unload(Inbox(hass, mgr, inbox_entity).start())

    async def _options_changed(hass_: HomeAssistant, entry_: ConfigEntry) -> None:
        await hass_.config_entries.async_reload(entry_.entry_id)
    entry.async_on_unload(entry.add_update_listener(_options_changed))

    # eigene Seite „Einkauf“ in der Seitenleiste
    if "einkauf" not in hass.data.get("frontend_panels", {}):
        await panel_custom.async_register_panel(
            hass,
            webcomponent_name="smart-einkauf-panel",
            frontend_url_path="einkauf",
            sidebar_title="Einkauf",
            sidebar_icon="mdi:cart-outline",
            module_url=f"{CARD_URL}?v={VERSION}",
            require_admin=False,
            config={},
        )

    @callback
    def tick(_now) -> None:
        if mgr.data.close_stale_trips():
            mgr.changed()
        # Fotos von abgehakten/entfernten Einträgen aufräumen
        hass.async_add_executor_job(_cleanup_photos, hass.config.path(PHOTO_DIR),
                                    _referenced_photos(mgr.data.data))

    entry.async_on_unload(async_track_time_interval(hass, tick, timedelta(minutes=5)))

    @callback
    def kosten_changed(_event) -> None:   # Namen/Zuordnung in der Kosten-App geändert
        mgr.broadcast()
    entry.async_on_unload(hass.bus.async_listen("kosten_geaendert", kosten_changed))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    mgr: Manager = hass.data[DOMAIN]["manager"]
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    await mgr.store.async_save(mgr.data.data)
    frontend.async_remove_panel(hass, "einkauf")
    for service in ("add_item", "import_items", "remove_source", "clear_list"):
        hass.services.async_remove(DOMAIN, service)
    return True
