"""Smart Einkauf als To-do-Liste – damit funktionieren Sprachbefehle über Assist.

Beispiele (Assist, Deutsch):
  „Setze Milch auf die Einkaufsliste“
  „Füge 2 Packungen Nudeln zur Einkaufsliste hinzu“
  „Was steht auf der Einkaufsliste?“

Unbekannte Artikel landen wie gewohnt auf der Liste und lösen in der App die
Läden-Abfrage aus. Abhaken über die To-do-Liste entfernt den Artikel ohne
Lerneffekt (die Abhak-Reihenfolge lernt nur die App im Laden).
"""
from __future__ import annotations

import re

from homeassistant.components.todo import (
    TodoItem,
    TodoItemStatus,
    TodoListEntity,
    TodoListEntityFeature,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, EVENT_UNKNOWN

# gesprochene Einheiten -> Einheiten der Einkaufsliste
_UNIT_WORDS = {
    "stück": "Stück", "stk": "Stück",
    "packung": "Packung", "packungen": "Packung", "packs": "Packung", "pack": "Packung",
    "päckchen": "Packung", "paket": "Packung", "pakete": "Packung",
    "dose": "Dose", "dosen": "Dose",
    "flasche": "Flasche", "flaschen": "Flasche",
    "kiste": "Kiste", "kisten": "Kiste",
    "sixpack": "Sixpack", "sixpacks": "Sixpack",
    "bund": "Bund", "bunde": "Bund",
    "g": "g", "gramm": "g",
    "kg": "kg", "kilo": "kg", "kilogramm": "kg",
    "ml": "ml", "milliliter": "ml",
    "l": "l", "liter": "l",
}
_NUMBER_WORDS = {
    "ein": 1, "eine": 1, "einen": 1, "einem": 1, "zwei": 2, "drei": 3, "vier": 4,
    "fünf": 5, "sechs": 6, "sieben": 7, "acht": 8, "neun": 9, "zehn": 10,
    "elf": 11, "zwölf": 12, "halbe": 0.5, "halbes": 0.5, "halben": 0.5,
}
_NUM_UNIT_GLUED = re.compile(r"^(\d+(?:[.,]\d+)?)([a-zA-ZäöüÄÖÜ]+)$")   # „500g“


def parse_spoken(text: str) -> tuple[str, float | None, str | None]:
    """„2 Packungen Nudeln“ -> ("Nudeln", 2, "Packung"); „Milch“ -> ("Milch", None, None)."""
    words = text.strip().split()
    qty: float | None = None
    unit: str | None = None
    if words:
        first = words[0].lower()
        glued = _NUM_UNIT_GLUED.match(first)
        if glued and glued.group(2).lower() in _UNIT_WORDS:
            qty = float(glued.group(1).replace(",", "."))
            unit = _UNIT_WORDS[glued.group(2).lower()]
            words = words[1:]
        else:
            try:
                qty = float(first.replace(",", "."))
            except ValueError:
                qty = _NUMBER_WORDS.get(first)
            if qty is not None:
                words = words[1:]
                if words and words[0].lower() in _UNIT_WORDS:
                    unit = _UNIT_WORDS[words[0].lower()]
                    words = words[1:]
    name = " ".join(words).strip()
    if not name:                       # z. B. nur „Eier“ wurde als Zahl gelesen
        return text.strip(), None, None
    return name, qty, unit


def _fmt_qty(qty: float) -> str:
    return (f"{qty:g}").replace(".", ",")


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry,
                            async_add_entities: AddEntitiesCallback) -> None:
    async_add_entities([SmartEinkaufTodo(hass, entry)])


class SmartEinkaufTodo(TodoListEntity):
    """Die offene Einkaufsliste als To-do-Liste „Einkaufsliste“."""

    _attr_has_entity_name = False
    _attr_name = "Einkaufsliste"
    _attr_icon = "mdi:cart-outline"
    _attr_should_poll = False
    _attr_supported_features = (
        TodoListEntityFeature.CREATE_TODO_ITEM
        | TodoListEntityFeature.UPDATE_TODO_ITEM
        | TodoListEntityFeature.DELETE_TODO_ITEM
    )

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self._attr_unique_id = f"{entry.entry_id}_einkaufsliste"

    @property
    def _mgr(self):
        return self.hass.data[DOMAIN]["manager"]

    async def async_added_to_hass(self) -> None:
        @callback
        def _changed(_snap: dict) -> None:
            self.async_write_ha_state()
        self.async_on_remove(self._mgr.subscribe(_changed))

    @property
    def todo_items(self) -> list[TodoItem]:
        data = self._mgr.data.data
        result = []
        for iid, entry in data["list"].items():
            item = data["items"].get(iid)
            if item is None:
                continue
            amounts = ", ".join(f"{_fmt_qty(a['qty'])} {a['unit']}" for a in entry.get("amounts", []))
            desc = " · ".join(x for x in (amounts, entry.get("note") or "") if x) or None
            result.append(TodoItem(uid=iid, summary=item["name"],
                                   status=TodoItemStatus.NEEDS_ACTION, description=desc))
        return result

    async def async_create_todo_item(self, item: TodoItem) -> None:
        name, qty, unit = parse_spoken(item.summary or "")
        if not name:
            return
        mgr = self._mgr
        _iid, unknown = mgr.add_by_name(name, qty, unit, None)
        mgr.changed()
        if unknown:
            self.hass.bus.async_fire(EVENT_UNKNOWN, {"artikel": [name]})

    async def async_update_todo_item(self, item: TodoItem) -> None:
        mgr = self._mgr
        if item.uid not in mgr.data.data["list"]:
            return
        if item.status == TodoItemStatus.COMPLETED:
            mgr.data.remove_from_list(item.uid)      # ohne Lerneffekt
            mgr.changed()

    async def async_delete_todo_items(self, uids: list[str]) -> None:
        mgr = self._mgr
        for uid in uids:
            mgr.data.remove_from_list(uid)
        mgr.changed()
