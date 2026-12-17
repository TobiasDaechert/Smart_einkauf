# Smart Einkauf

![Smart Einkauf](icon.png)

Lernende Einkaufsliste für Home Assistant – mit Läden, gelernter Abhak-Reihenfolge, Offline-App fürs Handy und Sprachbefehlen über Assist.

*A learning shopping list for Home Assistant (German/English UI).*

## Funktionen

- **Läden:** Jeder Artikel weiß, in welchen Läden es ihn gibt. Oben wählst du den Laden, die Liste zeigt nur, was es dort gibt – oder alles in der Gesamtübersicht.
- **Lernende Reihenfolge:** Die Liste merkt sich, in welcher Reihenfolge du im Laden abhakst, und sortiert sich danach. Umsortiert wird nie während des Einkaufs, bei größeren Änderungen fragt die App nach.
- **Live-Synchronisation:** Abhaken erscheint sofort auf allen Geräten – auch wenn zwei Personen gleichzeitig einkaufen.
- **Offline-App:** Unter `https://<dein-home-assistant>/smart_einkauf_app/` gibt es eine eigenständige App für den Startbildschirm. Ohne Empfang im Laden wird zwischengespeichert und später nachsynchronisiert.
- **Komfort:** Live-Suche beim Anlegen, Mengen und Einheiten, Kommentare und Fotos pro Artikel, Symbole, mehrere Designs, Deutsch/Englisch, Einstellungen pro Home-Assistant-Benutzer.
- **Sprachbefehle:** Die Liste erscheint als To-do-Liste **„Einkaufsliste“**, dadurch funktioniert Assist direkt. Amazon Echo / Alexa wird über eine Eingangsliste angebunden (siehe unten).

## Installation über HACS

1. HACS öffnen → oben rechts **⋮** → **Benutzerdefinierte Repositories**.
2. Repository `https://github.com/TobiasDaechert/smart-einkauf` eintragen, Typ **Integration**, hinzufügen.
3. **Smart Einkauf** in HACS suchen und **Herunterladen**.
4. Home Assistant neu starten.
5. **Einstellungen → Geräte & Dienste → Integration hinzufügen → Smart Einkauf**.

Danach steht **„Einkauf“** in der Seitenleiste. Alternativ die Karte `custom:smart-einkauf-card` auf einem Dashboard einfügen.

Deine Daten (Läden, Artikel, Liste, gelernte Reihenfolgen) liegen lokal in `.storage/smart_einkauf` und bleiben bei Updates erhalten.

## Sprachbefehle (Assist)

Beispiele:

- „Setze Milch auf die Einkaufsliste“
- „Füge 2 Packungen Nudeln zur Einkaufsliste hinzu“
- „Füge 500 g Hackfleisch zur Einkaufsliste hinzu“
- „Was steht auf der Einkaufsliste?“

Mengen und Einheiten am Anfang werden erkannt (Stück, Packung, Dose, Flasche, Kiste, Sixpack, Bund, g, kg, ml, l). Unbekannte Artikel landen auf der Liste, die App fragt beim nächsten Öffnen, in welchen Läden es sie gibt.

**Hinweis:** Wenn die eingebaute Home-Assistant-Integration „Einkaufsliste“ (Shopping List) aktiv ist, heißen beide Listen gleich. Dann die eingebaute Integration entfernen oder die Entität `todo.einkaufsliste` von Smart Einkauf umbenennen.

## Amazon Echo / Alexa

Alexa kann Artikel nicht direkt an Home Assistant schicken, aber sie schreibt zuverlässig auf ihre eigene Einkaufsliste. Smart Einkauf holt die Einträge von dort ab:

1. In Home Assistant die Integration **Alexa Devices** einrichten (Anmeldung mit dem Amazon-Konto, Authenticator-App für die Zwei-Faktor-Anmeldung nötig). Sie stellt die Alexa-Einkaufsliste als To-do-Liste bereit.
2. **Einstellungen → Geräte & Dienste → Smart Einkauf → Konfigurieren** und bei **Eingangsliste** die Alexa-Einkaufsliste wählen.
3. Fertig: „Alexa, setze Milch auf die Einkaufsliste“ oder „Alexa, setze zwei Dosen Tomaten auf die Einkaufsliste“.

Neue Einträge werden übernommen (inklusive Menge und Einheit) und auf der Alexa-Liste gelöscht. Unbekannte Artikel fragt die App wie gewohnt nach Läden ab. Die Eingangsliste funktioniert mit jeder To-do-Liste, also auch mit anderen Sprachassistenten oder Listen-Apps.

## Dienste für Automationen

| Dienst | Zweck |
| --- | --- |
| `smart_einkauf.add_item` | Einen Artikel hinzufügen (`name`, optional `quantity`, `unit`, `source`) |
| `smart_einkauf.import_items` | Mehrere Artikel auf einmal hinzufügen |
| `smart_einkauf.remove_source` | Alles entfernen, was mit einer bestimmten Herkunft hinzugefügt wurde |
| `smart_einkauf.clear_list` | Liste leeren (bekannte Artikel bleiben) |

Ereignisse: `smart_einkauf_unbekannter_artikel` (neuer, noch nicht zugeordneter Artikel) und `smart_einkauf_geaendert` (Liste geändert, mit Anzahl offener Artikel).

## Lizenz

MIT
