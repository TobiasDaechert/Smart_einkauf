"""Smart Einkauf – lernende Einkaufsliste für Home Assistant.

Die eigentliche Logik steht in core.py und logic.py. Diese Datei bleibt bei
Updates unverändert, damit neue Versionen ohne Umbenennen eingespielt werden können.
"""
from .core import async_setup_entry, async_unload_entry  # noqa: F401
