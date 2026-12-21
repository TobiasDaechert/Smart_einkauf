"""Einrichtung über die Oberfläche (keine Eingaben nötig) und Optionen."""
from __future__ import annotations

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import CONF_INBOX, DOMAIN


class SmartEinkaufConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return self.async_create_entry(title="Smart Einkauf", data={})
        return self.async_show_form(step_id="user")

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return SmartEinkaufOptionsFlow()


class SmartEinkaufOptionsFlow(config_entries.OptionsFlow):
    """Optionen: Eingangsliste (z. B. Alexa-Einkaufsliste) wählen."""

    async def async_step_init(self, user_input=None):
        if user_input is not None:
            return self.async_create_entry(data={CONF_INBOX: user_input.get(CONF_INBOX) or ""})
        own = self.hass.states.async_entity_ids("todo")
        exclude = [e for e in own if e.startswith("todo.einkaufsliste")]
        current = self.config_entry.options.get(CONF_INBOX) or None
        field = vol.Optional(CONF_INBOX, description={"suggested_value": current}) if current \
            else vol.Optional(CONF_INBOX)
        schema = vol.Schema({
            field: selector.EntitySelector(
                selector.EntitySelectorConfig(domain="todo", exclude_entities=exclude)),
        })
        return self.async_show_form(step_id="init", data_schema=schema)
