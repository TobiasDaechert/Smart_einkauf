"""Konstanten für Smart Einkauf."""
DOMAIN = "smart_einkauf"
VERSION = "2.0.0"
STORAGE_KEY = "smart_einkauf"
STORAGE_VERSION = 1
CARD_URL = "/smart_einkauf/smart-einkauf-card.js"
APP_URL = "/smart_einkauf_app/"
APP_FILES = ("app.js", "sw.js", "manifest.json", "icon-192.png", "icon-512.png",
             "icon-maskable-512.png", "apple-touch-icon.png")
EVENT_UNKNOWN = "smart_einkauf_unbekannter_artikel"
EVENT_CHANGED = "smart_einkauf_geaendert"
CONF_INBOX = "inbox_entity"
