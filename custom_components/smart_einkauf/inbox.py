"""Eingangsliste: Artikel aus einer anderen To-do-Liste übernehmen (z. B. Alexa).

Gedacht für Amazon Echo: „Alexa, setze Milch auf die Einkaufsliste“ landet auf der
Alexa-Einkaufsliste. Die Home-Assistant-Integration „Alexa Devices“ stellt diese
Liste als To-do-Entität bereit. Smart Einkauf beobachtet die gewählte Liste,
übernimmt jeden neuen Eintrag und entfernt ihn danach dort wieder – Alexa ist
also nur der Briefkasten, die eigentliche Liste bleibt Smart Einkauf.
"""
from __future__ import annotations

import logging
from datetime import timedelta
from typing import Callable

from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval

from .const import EVENT_UNKNOWN
from .todo import parse_spoken

_LOGGER = logging.getLogger(__name__)
POLL = timedelta(minutes=2)          # zusätzlich zur Statusänderung, falls ein Ereignis fehlt


class Inbox:
    def __init__(self, hass: HomeAssistant, mgr, entity_id: str) -> None:
        self.hass = hass
        self.mgr = mgr
        self.entity_id = entity_id
        self._busy = False
        self._done: set[str] = set()      # bereits übernommene Einträge (falls Löschen nicht geht)

    @callback
    def start(self) -> Callable[[], None]:
        unsubs = [
            async_track_state_change_event(self.hass, [self.entity_id], self._on_change),
            async_track_time_interval(self.hass, self._on_tick, POLL),
        ]
        self.hass.async_create_task(self.async_pull())

        def stop() -> None:
            for u in unsubs:
                u()
        return stop

    @callback
    def _on_change(self, _event: Event) -> None:
        self.hass.async_create_task(self.async_pull())

    @callback
    def _on_tick(self, _now) -> None:
        self.hass.async_create_task(self.async_pull())

    async def async_pull(self) -> None:
        if self._busy or self.hass.states.get(self.entity_id) is None:
            return
        self._busy = True
        try:
            resp = await self.hass.services.async_call(
                "todo", "get_items", {"status": ["needs_action"]},
                target={"entity_id": self.entity_id}, blocking=True, return_response=True)
            items = (resp or {}).get(self.entity_id, {}).get("items", [])
            new = [i for i in items if i.get("uid") not in self._done and (i.get("summary") or "").strip()]
            if not new:
                return
            unknown: list[str] = []
            for it in new:
                name, qty, unit = parse_spoken(it["summary"])
                name = name[:1].upper() + name[1:]          # Alexa schreibt oft klein
                _iid, unk = self.mgr.add_by_name(name, qty, unit, None)
                if unk:
                    unknown.append(name)
                self._done.add(it["uid"])
            self.mgr.changed()
            if unknown:
                self.hass.bus.async_fire(EVENT_UNKNOWN, {"artikel": unknown})
            await self._clear_source([i["uid"] for i in new])
        except Exception:  # noqa: BLE001 – die Eingangsliste darf die Einkaufsliste nie stören
            _LOGGER.exception("Smart Einkauf: Übernahme aus %s fehlgeschlagen", self.entity_id)
        finally:
            self._busy = False

    async def _clear_source(self, uids: list[str]) -> None:
        """Übernommene Einträge in der Quelle löschen, sonst wenigstens abhaken."""
        try:
            await self.hass.services.async_call(
                "todo", "remove_item", {"item": uids},
                target={"entity_id": self.entity_id}, blocking=True)
            return
        except Exception:  # noqa: BLE001
            _LOGGER.debug("Löschen in %s nicht möglich, hake stattdessen ab", self.entity_id)
        for uid in uids:
            try:
                await self.hass.services.async_call(
                    "todo", "update_item", {"item": uid, "status": "completed"},
                    target={"entity_id": self.entity_id}, blocking=True)
            except Exception:  # noqa: BLE001
                _LOGGER.debug("Abhaken von %s in %s nicht möglich", uid, self.entity_id)
