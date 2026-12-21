/*  Smart Einkauf \u2013 Dashboard-Karte f\u00fcr Home Assistant
 *  type: custom:smart-einkauf-card
 *  Optionen: pending_popup (true/false) \u2013 L\u00e4den-Abfrage f\u00fcr unbekannte Artikel auf diesem Ger\u00e4t zeigen
 */
(() => {
const VERSION = "2.0.1";
const LS_CACHE = "se_cache", LS_QUEUE = "se_queue", LS_ICONS = "se_icons", SS_STORE = "se_store";

// ---------------------------------------------------------------- Hilfen
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const UML = { "\u00e4": "ae", "\u00f6": "oe", "\u00fc": "ue", "\u00df": "ss" };
const tokens = (t) => (t || "").toLowerCase().replace(/[\u00e4\u00f6\u00fc\u00df]/g, (c) => UML[c]).split(/[^a-z0-9]+/).filter(Boolean);
const SUF = ["en", "er", "es", "em", "e", "n", "s"];
const stem = (t) => { for (const s of SUF) if (t.endsWith(s) && t.length - s.length >= 3) return t.slice(0, -s.length); return t; };
const identity = (n) => tokens(n).map(stem).sort().join(" ");
function matchScore(query, name) {
  const qs = tokens(query).map(stem);
  if (!qs.length) return 0;
  const nt = tokens(name), full = nt.join("");
  if (!qs.every((s) => full.includes(s))) return 0;
  let score = 10;
  for (const s of qs) if (nt.some((t) => t.startsWith(s))) score += 3;
  if (identity(query) === identity(name)) score += 20;
  return score - full.length / 20;
}
// ------------------------------------------------------------- Sprache
const EN = {"Du hast bei {0} eingekauft, den Einkauf aber noch nicht beendet. Mit \u2715 fragt die App beim n\u00e4chsten \u00d6ffnen wieder.": "You shopped at {0} but haven\u2019t finished the trip yet. With \u2715 the app asks again next time you open it.","Einkauf beenden": "Finish shopping", "Einkauf bei {0} beenden": "Finish shopping at {0}","Davon nur f\u00fcr {0} (optional)": "Of which only for {0} (optional)", "\u201eFertig & teilen\u201c: Der Rest wird halbiert, und was nur f\u00fcr die andere Person war, zahlt sie ganz. \u201eNicht verrechnen\u201c schlie\u00dft den Einkauf nur ab.": "\u201cDone & share\u201d: the rest is halved, and whatever was only for the other person, they pay in full. \u201cDon\u2019t share\u201d only finishes the trip.", "Die privaten Anteile k\u00f6nnen zusammen nicht gr\u00f6\u00dfer als der Betrag sein.": "The private parts together can\u2019t be larger than the amount.", "Einkauf bei {0} abgeschlossen \u2013 eingetragen: {1}": "Shopping at {0} finished \u2013 recorded: {1}", "{0} geteilt": "{0} shared", "{0} nur f\u00fcr {1}": "{0} only for {1}","\u201eFertig & teilen\u201c halbiert den Rest und tr\u00e4gt ihn in die Kosten-App ein. \u201eNicht verrechnen\u201c schlie\u00dft den Einkauf nur ab.": "\u201cDone & share\u201d halves the rest and adds it to the cost app. \u201cDon\u2019t share\u201d only finishes the trip.", "Fertig & teilen": "Done & share", "Davon nur f\u00fcr {0} \u2013 wird nicht geteilt (optional)": "Of which only for {0} \u2013 not shared (optional)","Davon privat \u2013 nicht teilen (optional)": "Of which private \u2013 not shared (optional)", "Z. B. eine Dartscheibe nur f\u00fcr dich: Dieser Teil wird nicht geteilt.": "E.g. a dart board just for you: this part is not shared.", "Nicht verrechnen": "Don\u2019t share", "\u201eFertig & \u00fcbertragen\u201c schickt den geteilten Betrag an die Kosten-App. \u201eNicht verrechnen\u201c schlie\u00dft den Einkauf ab, ohne etwas einzutragen \u2013 z. B. wenn alles nur f\u00fcr dich war. Ohne Empfang wird alles nachgeholt.": "\u201cDone & transfer\u201d sends the shared amount to the cost app. \u201cDon\u2019t share\u201d finishes the trip without an entry \u2013 e.g. if everything was just for you. Without reception everything is done later.", "Bitte den bezahlten Betrag eingeben \u2013 oder \u201eNicht verrechnen\u201c.": "Please enter the amount paid \u2013 or \u201cDon\u2019t share\u201d.", "Der private Anteil kann nicht gr\u00f6\u00dfer als der Betrag sein.": "The private part can\u2019t be larger than the amount.", "Einkauf bei {0} abgeschlossen \u2013 nicht verrechnet": "Shopping at {0} finished \u2013 not shared","Einkauf fertig": "Shopping done", "Kosten": "Costs", "Aus": "Off", "\u201eEinkauf fertig\u201c mit Betrag": "\u201cShopping done\u201d with amount", "Zeigt im Laden den Knopf \u201eEinkauf fertig\u201c. Betrag und wer bezahlt hat, gehen an die Kosten-App. Gilt f\u00fcr alle Benutzer.": "Shows the \u201cShopping done\u201d button in a store. Amount and payer go to the cost app. Applies to all users.", "Einkauf bei {0} fertig": "Shopping at {0} done", "Bezahlter Betrag": "Amount paid", "Bezahlt von": "Paid by", "Aufteilung": "Split", "Je zur H\u00e4lfte": "Half each", "Nur f\u00fcr {0}": "Only for {0}", "Der Einkauf wird sofort ausgewertet, und der Betrag landet in der Kosten-App. Ohne Empfang wird beides nachgeholt.": "The trip is evaluated right away and the amount goes to the cost app. Without reception both are done later.", "Ohne Betrag": "Without amount", "Fertig & \u00fcbertragen": "Done & transfer", "Bitte den bezahlten Betrag eingeben \u2013 oder \u201eOhne Betrag\u201c.": "Please enter the amount paid \u2013 or \u201cWithout amount\u201d.", "Einkauf bei {0} abgeschlossen \u2013 {1} \u00fcbertragen": "Shopping at {0} finished \u2013 {1} transferred", "Einkauf bei {0} abgeschlossen": "Shopping at {0} finished","Einstellungen f\u00fcr <b>{0}</b> \u2013 gelten auf allen Ger\u00e4ten, auf denen du angemeldet bist.": "Settings for <b>{0}</b> \u2013 they apply on every device you are signed in on.", "Sprache": "Language", "Als Grundeinstellung f\u00fcr alle Benutzer \u00fcbernehmen (Sprache bleibt pers\u00f6nlich)": "Use as the default for all users (language stays personal)","Klassisch": "Classic", "Gr\u00fcn & Hellblau": "Green & light blue", "Design": "Design", "Gilt f\u00fcr alle Ger\u00e4te. Anordnung und Bedienung bleiben gleich.": "Applies to all devices. Layout and controls stay the same.", "Passend zum Design": "Matching the design","Hellblau": "Light blue","Mint": "Mint","Sand": "Sand","Lavendel": "Lavender","Grau": "Grey","Wei\u00df": "White","Die Integration \u201eSmart Einkauf\u201c ist nicht eingerichtet (Einstellungen \u2192 Ger\u00e4te & Dienste \u2192 Integration hinzuf\u00fcgen).": "The \u201cSmart Einkauf\u201d integration is not set up (Settings \u2192 Devices & services \u2192 Add integration).","Daf\u00fcr wird eine Verbindung ben\u00f6tigt.": "This needs a connection.","Fehler: ": "Error: ","Lade Einkaufsliste \u2026": "Loading shopping list \u2026","Synchronisiere \u2026": "Syncing \u2026"," \u2013 {0} \u00c4nderung(en) warten": " \u2013 {0} change(s) waiting"," \u2013 \u00c4nderungen werden gespeichert": " \u2013 changes are being saved","Artikel noch nicht vollst\u00e4ndig gepr\u00fcft": "Items not fully checked yet","Laden anlegen": "Add store","Einstellungen": "Settings","{0} Artikel offen \u00b7 tippen zum Abhaken": "{0} open \u00b7 tap to check off","Alles erledigt": "All done","Alle": "All","vor \u201e{0}\u201c": "before \u201c{0}\u201d","nach \u201e{0}\u201c": "after \u201c{0}\u201d","an den Anfang": "to the top","\u201e<b>{0}</b>\u201c wurde mehrfach an anderer Stelle abgehakt. Neu einsortieren ({1})?": "\u201c<b>{0}</b>\u201d was checked off at a different spot several times. Move it ({1})?","Ja, neu sortieren": "Yes, move it","Nein": "No","Einkaufsliste": "Shopping list","{0} Artikel offen \u00b7 Laden w\u00e4hlen zum Einkaufen": "{0} open \u00b7 pick a store to shop","Nichts zu kaufen": "Nothing to buy","F\u00fcr diesen Laden ist nichts auf der Liste.": "Nothing on the list for this store.","Die Liste ist leer.<br>Tippe unten rechts auf + .": "The list is empty.<br>Tap + at the bottom right.","Noch ohne feste Position \u2013 wird beim Abhaken eingelernt": "No fixed position yet \u2013 learned when you check it off","Laden?": "Store?","Artikel hinzuf\u00fcgen": "Add item","\u201e{0}\u201c abgehakt": "\u201c{0}\u201d checked off","\u201e{0}\u201c entfernt": "\u201c{0}\u201d removed","R\u00fcckg\u00e4ngig": "Undo","\u201e{0}\u201c mit \u201e{1}\u201c zusammenf\u00fchren? L\u00e4den, Reihenfolge und Mengen werden \u00fcbernommen.": "Merge \u201c{0}\u201d into \u201c{1}\u201d? Stores, order and amounts are carried over.","\u201e{0}\u201c endg\u00fcltig l\u00f6schen? L\u00e4den, Symbol und gelernte Position gehen verloren.": "Delete \u201c{0}\u201d permanently? Stores, icon and learned position will be lost.","Laden \u201e{0}\u201c l\u00f6schen? Artikel, die nur dort erh\u00e4ltlich waren, fragen danach wieder nach einem Laden.": "Delete store \u201c{0}\u201d? Items that were only available there will ask for a store again.","Abbrechen": "Cancel","Ja": "Yes","Schlie\u00dfen": "Close","Neuer Laden": "New store","z. B. Rewe": "e.g. Rewe","Anlegen": "Create","Laden bearbeiten": "Edit store","Position in der Leiste": "Position in the bar","Ganz nach vorne": "Move to front","\u2190 Weiter vorne": "\u2190 Further forward","Weiter hinten \u2192": "Further back \u2192","Die L\u00e4den sortieren sich nach deinen Eink\u00e4ufen der letzten 3 Monate (hier: {0}). Bei gleich vielen Eink\u00e4ufen gilt die Reihenfolge, die du hier festlegst.": "Stores are sorted by your shopping trips in the last 3 months (here: {0}). With equal trips, the order you set here applies.","Artikel zuordnen \u2026": "Assign items \u2026","Laden l\u00f6schen": "Delete store","Speichern": "Save","weniger": "less","mehr": "more","Artikel suchen oder neu eingeben": "Search or enter a new item","Ein Wort reicht \u2013 z. B. \u201eTomate\u201c findet auch \u201eTomaten passiert\u201c.": "One word is enough \u2013 e.g. \u201cTomate\u201d also finds \u201cTomaten passiert\u201d.","noch kein Laden": "no store yet","auf Liste: ": "on list: ","\u201e{0}\u201c neu anlegen": "Create \u201c{0}\u201d","Menge": "Amount","Steht schon auf der Liste ({0}) \u2013 die Menge wird erg\u00e4nzt.": "Already on the list ({0}) \u2013 the amount will be added.","Kommentar": "Comment","(optional, verschwindet nach dem Abhaken)": "(optional, removed after checking off)","z. B. die gro\u00dfe Packung": "e.g. the large pack","\u2190 Andere Suche": "\u2190 Other search","Hinzuf\u00fcgen": "Add","Wo gibt es \u201e{0}\u201c?": "Where can you get \u201c{0}\u201d?","Symbol": "Icon","Suchen": "Search","Suche \u2026": "Searching \u2026","z. B. Bio": "e.g. organic","Anlegen & hinzuf\u00fcgen": "Create & add","Symbolsuche gerade nicht erreichbar \u2013 Symbol kann sp\u00e4ter per Gedr\u00fcckthalten gesetzt werden.": "Icon search is unavailable right now \u2013 you can set the icon later with a long press.","ohne": "none","Nichts gefunden \u2013 anderen (englischen) Begriff probieren.": "Nothing found \u2013 try a different (English) term.","Bitte eine Menge gr\u00f6\u00dfer 0 eingeben.": "Please enter an amount greater than 0.","\u201e{0}\u201c hinzugef\u00fcgt": "\u201c{0}\u201d added","Symbol konnte nicht geladen werden \u2013 Artikel wird ohne Symbol angelegt.": "Icon could not be loaded \u2013 the item is created without an icon.","\u201e{0}\u201c angelegt und hinzugef\u00fcgt": "\u201c{0}\u201d created and added","f\u00fcr: ": "for: ","(verschwindet nach dem Abhaken)": "(removed after checking off)","Gedr\u00fcckt halten \u00f6ffnet die Artikelverwaltung (L\u00e4den, Symbol, Name).": "Long press opens item management (stores, icon, name).","Von Liste entfernen": "Remove from list","Bitte eine Menge gr\u00f6\u00dfer 0 eingeben \u2013 oder \u201eVon Liste entfernen\u201c.": "Please enter an amount greater than 0 \u2013 or \u201cRemove from list\u201d.","Bild des Artikels": "Item picture","(bleibt dauerhaft)": "(kept permanently)","Foto": "Photo","Foto entfernen": "Remove photo","Anderes Foto": "Other photo","Foto aufnehmen oder ausw\u00e4hlen": "Take or choose a photo","Foto wird vorbereitet \u2026": "Preparing photo \u2026","Foto konnte nicht gelesen werden.": "The photo could not be read.","F\u00fcr Fotos wird eine Verbindung ben\u00f6tigt \u2013 Artikel wurde ohne Foto gespeichert.": "Photos need a connection \u2013 the item was saved without a photo.","Foto konnte nicht gespeichert werden: ": "The photo could not be saved: ","Foto ist nicht mehr vorhanden.": "The photo no longer exists.","Artikel verwalten": "Manage item","Erh\u00e4ltlich bei": "Available at","Tippe auf \u201eSuchen\u201c, um das Symbol zu \u00e4ndern.": "Tap \u201cSearch\u201d to change the icon.","Zusammenf\u00fchren \u2026": "Merge \u2026","Endg\u00fcltig l\u00f6schen": "Delete permanently","Symbol konnte nicht geladen werden.": "The icon could not be loaded.","Zusammenf\u00fchren": "Merge","\u201e{0}\u201c wird in den gew\u00e4hlten Artikel \u00fcbernommen und danach gel\u00f6scht.": "\u201c{0}\u201d is merged into the chosen item and then deleted.","Ziel-Artikel suchen": "Search target item","Keine Treffer.": "No matches.","\u201e{0}\u201c hat weniger Eink\u00e4ufe als die L\u00e4den davor \u2013 die H\u00e4ufigkeit geht vor.": "\u201c{0}\u201d has fewer trips than the stores before it \u2013 frequency comes first.","\u201e{0}\u201c ist jetzt an Position {1}.": "\u201c{0}\u201d is now at position {1}.","Sprache (dieses Ger\u00e4t)": "Language (this device)","Automatisch": "Automatic","Automatisch = Sprache deines Home-Assistant-Benutzers.": "Automatic = language of your Home Assistant user.","Darstellung der Artikel": "Item display","Symbole": "Icons","Bilder": "Pictures","Hintergrundfarbe": "Background colour","Hintergrundbild (optional)": "Background image (optional)","Bild per Samba nach <b>config/www/einkauf/</b> kopieren und hier <b>/local/einkauf/dateiname.jpg</b> eintragen. Leer lassen = Farbe.": "Copy the image via Samba to <b>config/www/einkauf/</b> and enter <b>/local/einkauf/filename.jpg</b> here. Leave empty = colour.","Bild abschw\u00e4chen:": "Fade image:","Darstellung und Hintergrund gelten f\u00fcr alle Ger\u00e4te, die Sprache nur f\u00fcr dieses.": "Display and background apply to all devices, the language only to this one.","Jeder Artikel kann ein eigenes Foto bekommen. Es erscheint im Kreis der Kachel statt des Symbols und bleibt dauerhaft.": "Each item can get its own photo. It appears in the tile\u2019s circle instead of the icon and is kept permanently.","Wie bisher: Ein Foto ist ein Hinweis f\u00fcr den Einkauf und wird nach dem Abhaken gel\u00f6scht. Dauerhafte Bilder bleiben gespeichert und erscheinen wieder, wenn du zur\u00fcck auf \u201eBilder\u201c stellst.": "As before: a photo is a shopping hint and is deleted after checking off. Permanent pictures stay stored and reappear when you switch back to \u201cPictures\u201d.","Was gibt es bei {0}?": "What does {0} have?","Tippe bei jedem Artikel auf \u2713 (gibt es) oder \u2715 (gibt es nicht). Dein Stand wird gespeichert \u2013 du kannst jederzeit sp\u00e4ter weitermachen.": "Tap \u2713 (available) or \u2715 (not available) for each item. Your progress is saved \u2013 you can continue later at any time.","Offen": "Open","Artikel filtern": "Filter items","Alle \u00fcbrigen: gibt es nicht": "All remaining: not available","{0} von {1} Artikeln gepr\u00fcft": "{0} of {1} items checked","sonst nirgends": "nowhere else","gibt es": "available","gibt es nicht": "not available","Alle Artikel sind gepr\u00fcft": "All items are checked","Alle Artikel gepr\u00fcft": "All items checked","N\u00e4chstes Mal weitermachen": "Continue next time","\u00dcberspringen": "Skip","Noch {0} offen": "{0} left","Super \u2013 alle Artikel sind zugeordnet.": "Great \u2013 all items are assigned.","Neue Artikel": "New items","Sp\u00e4ter": "Later","Diese Artikel kennt die Einkaufsliste noch nicht. W\u00e4hle pro Artikel, wo es ihn gibt \u2013 dann kommt der n\u00e4chste.": "The shopping list doesn\u2019t know these items yet. Choose where each one is available \u2013 then the next one comes.","Speichern & weiter": "Save & next","Artikel {0} von {1}": "Item {0} of {1}","Neuer Artikel ist zugeordnet.": "New item is assigned.","Alle {0} neuen Artikel sind zugeordnet.": "All {0} new items are assigned.","Name": "Name","Wo gibt es das?": "Where is it available?","Oder ist das ein Artikel, den es schon gibt?": "Or is this an item that already exists?","\u00fcbernehmen \u2192": "use \u2192","Bitte mindestens einen Laden w\u00e4hlen \u2013 oder \u201eSp\u00e4ter\u201c.": "Please choose at least one store \u2013 or \u201cLater\u201d.","Zu \u201e{0}\u201c hinzugef\u00fcgt": "Added to \u201c{0}\u201d","Einkauf": "Shopping"};
let LANG = "de";
const LS_LANG = "se_lang";
const t = (s, ...a) => { const r = LANG === "en" && EN[s] !== undefined ? EN[s] : s; return r.replace(/\{(\d)\}/g, (_, i) => a[i] ?? ""); };
const fmtNum = (v) => { const x = String(Math.round(v * 1000) / 1000); return LANG === "en" ? x : x.replace(".", ","); };
const parseNum = (s) => { const v = parseFloat(String(s).replace(",", ".")); return isFinite(v) ? v : 0; };
const UNIT_NAMES = { "St\u00fcck": ["St\u00fcck", "St\u00fcck"], Packung: ["Packung", "Packungen"], Dose: ["Dose", "Dosen"], Glas: ["Glas", "Gl\u00e4ser"], Tube: ["Tube", "Tuben"], Flasche: ["Flasche", "Flaschen"], Kiste: ["Kiste", "Kisten"], Sixpack: ["Sixpack", "Sixpacks"], Bund: ["Bund", "Bund"], g: ["Gramm", "Gramm"], kg: ["kg", "kg"], ml: ["ml", "ml"], l: ["Liter", "Liter"] };
const UNIT_NAMES_EN = { "St\u00fcck": ["piece", "pieces"], Packung: ["pack", "packs"], Dose: ["can", "cans"], Glas: ["jar", "jars"], Tube: ["tube", "tubes"], Flasche: ["bottle", "bottles"], Kiste: ["crate", "crates"], Sixpack: ["six-pack", "six-packs"], Bund: ["bunch", "bunches"], g: ["g", "g"], kg: ["kg", "kg"], ml: ["ml", "ml"], l: ["litre", "litres"] };
const unitName = (u, v) => ((LANG === "en" ? UNIT_NAMES_EN : UNIT_NAMES)[u] || [u, u])[v === 1 ? 0 : 1];
/* g und kg (bzw. ml und l) werden zusammengerechnet: 500 g + 1 kg = 1,5 kg.
   Verschiedene Mengenarten (z. B. g und St\u00fcck) bleiben bewusst getrennt. */
const UNIT_PAIRS = [["g", "kg"], ["ml", "l"]];
function amountText(entry) {
  if (!entry) return "";
  const sum = [];
  for (const a of entry.amounts) { const x = sum.find((p) => p[0] === a.unit); if (x) x[1] += a.qty; else sum.push([a.unit, a.qty]); }
  for (const [small, big] of UNIT_PAIRS) {
    const i = sum.findIndex((p) => p[0] === small), j = sum.findIndex((p) => p[0] === big);
    if (i < 0 || j < 0) continue;
    const tot = sum[i][1] + sum[j][1] * 1000;
    sum[Math.min(i, j)] = tot >= 1000 ? [big, Math.round(tot) / 1000] : [small, tot];
    sum.splice(Math.max(i, j), 1);
  }
  return sum.map(([u, v]) => `${fmtNum(v)} ${unitName(u, v)}`).join(" + ");
}
const stepOf = (u, v) => (u === "g" || u === "ml") ? (v < 1000 ? 50 : 100) : (u === "kg" || u === "l") ? 0.5 : 1;
function stepVal(u, v, dir) {
  const s = stepOf(u, v + (dir < 0 ? -1e-9 : 0));
  if (dir > 0) return Math.round((Math.floor(v / s + 1e-9) * s + s) * 1000) / 1000;
  const n = Math.round((Math.ceil(v / s - 1e-9) * s - s) * 1000) / 1000;
  return n > 0 ? n : v;
}
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const clone = (o) => JSON.parse(JSON.stringify(o));
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* voll/gesperrt */ } };
const svgUrl = (svg) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg).replace(/'/g, "%27");
const THEMES = {
  klassisch: ["Klassisch", "Gr\u00fcn & Hellblau", {}],
  emerald: ["Emerald Olive", "Champagne Beige", { "--se-t1": "#7d8c64", "--se-t2": "#57673f", "--se-t3": "#3b4a2a", "--se-tb": "rgba(205,170,110,.6)", "--se-tsh": "rgba(45,55,25,.75)", "--se-tin": "rgba(0,0,0,.22)", "--se-tx": "#f6ecd6", "--se-tts": "rgba(0,0,0,.45)", "--se-ic": "#ecdcb4", "--se-edge": "rgba(222,190,128,.8)", "--se-med": "radial-gradient(circle at 35% 28%,rgba(255,236,196,.55),rgba(214,178,112,.16) 62%,rgba(0,0,0,.08))", "--se-s1": "rgba(255,252,246,.88)", "--se-s2": "rgba(240,231,216,.80)", "--se-sx": "#3a3020", "--se-sb": "rgba(190,150,90,.55)", "--se-ssh": "rgba(0,0,0,.45)", "--se-sin": "rgba(90,60,20,.10)", "--se-sg": "linear-gradient(transparent,transparent)", "--se-sel1": "#57673f", "--se-sel2": "#3b4a2a", "--se-selx": "#f6ecd6", "--se-f1": "#ecd29a", "--se-f2": "#b58d4c", "--se-fsh": "rgba(150,110,50,.8)", "--se-a1": "#7d8c64", "--se-a2": "#3b4a2a", "--se-ash": "rgba(45,55,25,.75)", "--se-c1": "#57673f", "--se-c2": "#3b4a2a", "--se-n1": "#c98d4a", "--se-n2": "#a8692c", "--se-n3": "#7d4718", "--se-ntx": "#fff3dc", "--se-nic": "#fbe3b8", "--se-nts": "rgba(60,25,0,.55)", "--se-bg": "radial-gradient(ellipse 80% 55% at 18% 0%,rgba(255,255,255,.30),transparent 60%),linear-gradient(118deg,transparent 28%,rgba(255,255,255,.13) 42%,transparent 58%),radial-gradient(ellipse 70% 50% at 100% 100%,rgba(0,0,0,.10),transparent 70%),linear-gradient(160deg,transparent 0%,rgba(255,255,255,.22) 18%,transparent 34%,rgba(0,0,0,.05) 52%,rgba(255,255,255,.18) 70%,transparent 86%),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0012%200.9%27%20numOctaves%3D%272%27%20seed%3D%2711%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.45%200%200%200%200%200.36%200%200%200%200%200.25%200.9%200%200%200%20-0.38%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),linear-gradient(170deg,#f3e7d2 0%,#e3d0b0 55%,#d4bd98 100%)", "--navy": "#2c3220", "--muted": "#6d6a58", "--blue": "#3b4a2a", "--se-htx": "#2c3220", "--se-hsub": "#5e5640", "--se-hsh": "rgba(255,245,225,.55)", "--se-dlg": "linear-gradient(rgba(255,252,246,0.5),rgba(255,249,240,0.5)),var(--se-bg)", "--se-fld": "rgba(255,255,255,.74)", "--se-fldb": "rgba(170,135,80,.40)", "--se-btn": "rgba(255,255,255,.62)", "--se-chip": "rgba(255,255,255,.62)", "--se-x": "rgba(255,255,255,.72)", "--se-hdl": "rgba(170,135,80,.55)", "--se-row": "rgba(255,255,255,.66)", "--se-rowb": "rgba(170,135,80,.30)", "--se-toast": "#3b4a2a", "--se-dedge": "rgba(222,190,128,.8)", "--se-focus": "rgba(200,160,90,.28)" }],
  forest: ["Midnight Forest", "Smoked Walnut", { "--se-t1": "#526251", "--se-t2": "#334334", "--se-t3": "#1d281f", "--se-tb": "rgba(205,170,110,.6)", "--se-tsh": "rgba(10,20,10,.85)", "--se-tin": "rgba(0,0,0,.22)", "--se-tx": "#f1e4c9", "--se-tts": "rgba(0,0,0,.45)", "--se-ic": "#e5d0a3", "--se-edge": "rgba(222,190,128,.8)", "--se-med": "radial-gradient(circle at 35% 28%,rgba(255,236,196,.55),rgba(214,178,112,.16) 62%,rgba(0,0,0,.08))", "--se-s1": "rgba(255,252,246,.88)", "--se-s2": "rgba(240,231,216,.80)", "--se-sx": "#22301f", "--se-sb": "rgba(190,150,90,.55)", "--se-ssh": "rgba(0,0,0,.45)", "--se-sin": "rgba(90,60,20,.10)", "--se-sg": "linear-gradient(transparent,transparent)", "--se-sel1": "#334334", "--se-sel2": "#1d281f", "--se-selx": "#f1e4c9", "--se-f1": "#dcae74", "--se-f2": "#9c6a35", "--se-fsh": "rgba(40,20,5,.8)", "--se-a1": "#526251", "--se-a2": "#1d281f", "--se-ash": "rgba(10,20,10,.85)", "--se-c1": "#334334", "--se-c2": "#1d281f", "--se-n1": "#f0d692", "--se-n2": "#d8b062", "--se-n3": "#b48a3c", "--se-ntx": "#3a2405", "--se-nic": "#5a3a08", "--se-nts": "rgba(255,240,200,.6)", "--se-bg": "radial-gradient(ellipse 80% 55% at 18% 0%,rgba(255,255,255,.30),transparent 60%),linear-gradient(118deg,transparent 28%,rgba(255,255,255,.13) 42%,transparent 58%),radial-gradient(ellipse 70% 50% at 100% 100%,rgba(0,0,0,.10),transparent 70%),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0016%200.011%27%20numOctaves%3D%273%27%20seed%3D%274%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeComponentTransfer%3E%3CfeFuncR%20type%3D%27table%27%20tableValues%3D%270%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%27%2F%3E%3C%2FfeComponentTransfer%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.17%200%200%200%200%200.08%200%200%200%200%200.03%200.38%200%200%200%200%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0022%200.016%27%20numOctaves%3D%272%27%20seed%3D%278%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeComponentTransfer%3E%3CfeFuncR%20type%3D%27table%27%20tableValues%3D%270%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%27%2F%3E%3C%2FfeComponentTransfer%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.17%200%200%200%200%200.08%200%200%200%200%200.03%200.18%200%200%200%200%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0016%200.011%27%20numOctaves%3D%273%27%20seed%3D%274%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeComponentTransfer%3E%3CfeFuncR%20type%3D%27table%27%20tableValues%3D%270%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%27%2F%3E%3C%2FfeComponentTransfer%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.17%200%200%200%200%200.08%200%200%200%200%200.03%200.22%200%200%200%200%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0012%200.9%27%20numOctaves%3D%272%27%20seed%3D%277%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.17%200%200%200%200%200.08%200%200%200%200%200.03%201.6%200%200%200%20-0.72%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),linear-gradient(172deg,#8a5f45 0%,#6e4834 55%,#583626 100%)", "--navy": "#22301f", "--muted": "#6a6458", "--blue": "#1d281f", "--se-htx": "#f7ead6", "--se-hsub": "rgba(247,234,214,.85)", "--se-hsh": "rgba(30,12,0,.55)", "--se-dlg": "linear-gradient(rgba(255,252,246,0.86),rgba(255,249,240,0.86)),var(--se-bg)", "--se-fld": "rgba(255,255,255,.74)", "--se-fldb": "rgba(170,135,80,.40)", "--se-btn": "rgba(255,255,255,.62)", "--se-chip": "rgba(255,255,255,.62)", "--se-x": "rgba(255,255,255,.72)", "--se-hdl": "rgba(170,135,80,.55)", "--se-row": "rgba(255,255,255,.66)", "--se-rowb": "rgba(170,135,80,.30)", "--se-toast": "#1d281f", "--se-dedge": "rgba(222,190,128,.8)", "--se-focus": "rgba(200,160,90,.28)" }],
  obsidian: ["Obsidian Black", "Natural Oak", { "--se-t1": "#444447", "--se-t2": "#26262a", "--se-t3": "#111113", "--se-tb": "rgba(205,170,110,.6)", "--se-tsh": "rgba(0,0,0,.8)", "--se-tin": "rgba(0,0,0,.22)", "--se-tx": "#efdcb4", "--se-tts": "rgba(0,0,0,.45)", "--se-ic": "#e3c891", "--se-edge": "rgba(222,190,128,.8)", "--se-med": "radial-gradient(circle at 35% 28%,rgba(255,236,196,.55),rgba(214,178,112,.16) 62%,rgba(0,0,0,.08))", "--se-s1": "rgba(255,252,246,.88)", "--se-s2": "rgba(240,231,216,.80)", "--se-sx": "#1a1a1a", "--se-sb": "rgba(190,150,90,.55)", "--se-ssh": "rgba(0,0,0,.45)", "--se-sin": "rgba(90,60,20,.10)", "--se-sg": "linear-gradient(transparent,transparent)", "--se-sel1": "#26262a", "--se-sel2": "#111113", "--se-selx": "#efdcb4", "--se-f1": "#2f2f33", "--se-f2": "#0f0f11", "--se-fsh": "rgba(0,0,0,.7)", "--se-a1": "#444447", "--se-a2": "#111113", "--se-ash": "rgba(0,0,0,.8)", "--se-c1": "#26262a", "--se-c2": "#111113", "--se-n1": "#c9843f", "--se-n2": "#a25f20", "--se-n3": "#7a4110", "--se-ntx": "#fff1dc", "--se-nic": "#fbe0b5", "--se-nts": "rgba(50,20,0,.55)", "--se-bg": "radial-gradient(ellipse 80% 55% at 18% 0%,rgba(255,255,255,.30),transparent 60%),linear-gradient(118deg,transparent 28%,rgba(255,255,255,.13) 42%,transparent 58%),radial-gradient(ellipse 70% 50% at 100% 100%,rgba(0,0,0,.10),transparent 70%),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0016%200.011%27%20numOctaves%3D%273%27%20seed%3D%2712%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeComponentTransfer%3E%3CfeFuncR%20type%3D%27table%27%20tableValues%3D%270%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%27%2F%3E%3C%2FfeComponentTransfer%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.33%200%200%200%200%200.2%200%200%200%200%200.09%200.38%200%200%200%200%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0022%200.016%27%20numOctaves%3D%272%27%20seed%3D%2716%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeComponentTransfer%3E%3CfeFuncR%20type%3D%27table%27%20tableValues%3D%270%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%200%200.15%201%200.15%200%27%2F%3E%3C%2FfeComponentTransfer%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.33%200%200%200%200%200.2%200%200%200%200%200.09%200.18%200%200%200%200%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0016%200.011%27%20numOctaves%3D%273%27%20seed%3D%2712%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeComponentTransfer%3E%3CfeFuncR%20type%3D%27table%27%20tableValues%3D%270%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%200.35%201%200.35%200%27%2F%3E%3C%2FfeComponentTransfer%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.33%200%200%200%200%200.2%200%200%200%200%200.09%200.22%200%200%200%200%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0012%200.9%27%20numOctaves%3D%272%27%20seed%3D%2715%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.33%200%200%200%200%200.2%200%200%200%200%200.09%201.6%200%200%200%20-0.72%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),linear-gradient(172deg,#d8b68b 0%,#c49c6e 55%,#ad8558 100%)", "--navy": "#1a1a1a", "--muted": "#6c665c", "--blue": "#111113", "--se-htx": "#1c140c", "--se-hsub": "#4a3826", "--se-hsh": "rgba(255,240,215,.5)", "--se-dlg": "linear-gradient(rgba(255,252,246,0.78),rgba(255,249,240,0.78)),var(--se-bg)", "--se-fld": "rgba(255,255,255,.74)", "--se-fldb": "rgba(170,135,80,.40)", "--se-btn": "rgba(255,255,255,.62)", "--se-chip": "rgba(255,255,255,.62)", "--se-x": "rgba(255,255,255,.72)", "--se-hdl": "rgba(170,135,80,.55)", "--se-row": "rgba(255,255,255,.66)", "--se-rowb": "rgba(170,135,80,.30)", "--se-toast": "#111113", "--se-dedge": "rgba(222,190,128,.8)", "--se-focus": "rgba(200,160,90,.28)" }],
  navy: ["Midnight Navy", "Pearl Greige", { "--se-t1": "#4a6489", "--se-t2": "#29406a", "--se-t3": "#15254a", "--se-tb": "rgba(205,170,110,.6)", "--se-tsh": "rgba(15,30,60,.8)", "--se-tin": "rgba(0,0,0,.22)", "--se-tx": "#f4e7cc", "--se-tts": "rgba(0,0,0,.45)", "--se-ic": "#ecd8ae", "--se-edge": "rgba(222,190,128,.8)", "--se-med": "radial-gradient(circle at 35% 28%,rgba(255,236,196,.55),rgba(214,178,112,.16) 62%,rgba(0,0,0,.08))", "--se-s1": "rgba(255,252,246,.88)", "--se-s2": "rgba(240,231,216,.80)", "--se-sx": "#18243a", "--se-sb": "rgba(190,150,90,.55)", "--se-ssh": "rgba(0,0,0,.45)", "--se-sin": "rgba(90,60,20,.10)", "--se-sg": "linear-gradient(transparent,transparent)", "--se-sel1": "#29406a", "--se-sel2": "#15254a", "--se-selx": "#f4e7cc", "--se-f1": "#e6cb92", "--se-f2": "#b38f52", "--se-fsh": "rgba(140,105,50,.8)", "--se-a1": "#4a6489", "--se-a2": "#15254a", "--se-ash": "rgba(15,30,60,.8)", "--se-c1": "#29406a", "--se-c2": "#15254a", "--se-n1": "#efcf88", "--se-n2": "#d6aa58", "--se-n3": "#b0812f", "--se-ntx": "#3a2405", "--se-nic": "#5a3e0a", "--se-nts": "rgba(255,240,200,.6)", "--se-bg": "radial-gradient(ellipse 80% 55% at 18% 0%,rgba(255,255,255,.30),transparent 60%),linear-gradient(118deg,transparent 28%,rgba(255,255,255,.13) 42%,transparent 58%),radial-gradient(ellipse 70% 50% at 100% 100%,rgba(0,0,0,.10),transparent 70%),linear-gradient(160deg,transparent 0%,rgba(255,255,255,.22) 18%,transparent 34%,rgba(0,0,0,.05) 52%,rgba(255,255,255,.18) 70%,transparent 86%),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0012%200.9%27%20numOctaves%3D%272%27%20seed%3D%2721%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.45%200%200%200%200%200.36%200%200%200%200%200.25%200.9%200%200%200%20-0.38%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),linear-gradient(170deg,#efe8e1 0%,#ddd3c9 55%,#cbbfb3 100%)", "--navy": "#18243a", "--muted": "#646a74", "--blue": "#15254a", "--se-htx": "#18243a", "--se-hsub": "#4f5664", "--se-hsh": "rgba(255,245,225,.55)", "--se-dlg": "linear-gradient(rgba(255,252,246,0.5),rgba(255,249,240,0.5)),var(--se-bg)", "--se-fld": "rgba(255,255,255,.74)", "--se-fldb": "rgba(170,135,80,.40)", "--se-btn": "rgba(255,255,255,.62)", "--se-chip": "rgba(255,255,255,.62)", "--se-x": "rgba(255,255,255,.72)", "--se-hdl": "rgba(170,135,80,.55)", "--se-row": "rgba(255,255,255,.66)", "--se-rowb": "rgba(170,135,80,.30)", "--se-toast": "#15254a", "--se-dedge": "rgba(222,190,128,.8)", "--se-focus": "rgba(200,160,90,.28)" }],
  plum: ["Royal Plum", "Marble Ivory", { "--se-t1": "#8a3f5c", "--se-t2": "#5e2340", "--se-t3": "#3d1125", "--se-tb": "rgba(205,170,110,.6)", "--se-tsh": "rgba(60,15,35,.8)", "--se-tin": "rgba(0,0,0,.22)", "--se-tx": "#f6e2bd", "--se-tts": "rgba(0,0,0,.45)", "--se-ic": "#f0d6a6", "--se-edge": "rgba(222,190,128,.8)", "--se-med": "radial-gradient(circle at 35% 28%,rgba(255,236,196,.55),rgba(214,178,112,.16) 62%,rgba(0,0,0,.08))", "--se-s1": "rgba(255,252,246,.88)", "--se-s2": "rgba(240,231,216,.80)", "--se-sx": "#3d1125", "--se-sb": "rgba(190,150,90,.55)", "--se-ssh": "rgba(0,0,0,.45)", "--se-sin": "rgba(90,60,20,.10)", "--se-sg": "linear-gradient(transparent,transparent)", "--se-sel1": "#5e2340", "--se-sel2": "#3d1125", "--se-selx": "#f6e2bd", "--se-f1": "#e8c48e", "--se-f2": "#b48546", "--se-fsh": "rgba(140,90,40,.8)", "--se-a1": "#8a3f5c", "--se-a2": "#3d1125", "--se-ash": "rgba(60,15,35,.8)", "--se-c1": "#5e2340", "--se-c2": "#3d1125", "--se-n1": "#ecc77f", "--se-n2": "#d29f49", "--se-n3": "#a8762a", "--se-ntx": "#3a2405", "--se-nic": "#5b3a08", "--se-nts": "rgba(255,240,200,.6)", "--se-bg": "radial-gradient(ellipse 80% 55% at 18% 0%,rgba(255,255,255,.30),transparent 60%),linear-gradient(118deg,transparent 28%,rgba(255,255,255,.13) 42%,transparent 58%),radial-gradient(ellipse 70% 50% at 100% 100%,rgba(0,0,0,.10),transparent 70%),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0019%200.0026%27%20numOctaves%3D%275%27%20seed%3D%2731%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeComponentTransfer%3E%3CfeFuncR%20type%3D%27table%27%20tableValues%3D%270%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%201%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200.8%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200.6%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%27%2F%3E%3C%2FfeComponentTransfer%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.55%200%200%200%200%200.45%200%200%200%200%200.35%200.6%200%200%200%200%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0045%27%20numOctaves%3D%274%27%20seed%3D%2738%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeComponentTransfer%3E%3CfeFuncR%20type%3D%27table%27%20tableValues%3D%270%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%201%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200.8%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200.6%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%200%27%2F%3E%3C%2FfeComponentTransfer%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.55%200%200%200%200%200.45%200%200%200%200%200.35%200.25%200%200%200%200%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),url('data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27900%27%20height%3D%27900%27%3E%3Cfilter%20id%3D%27n%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.003%27%20numOctaves%3D%273%27%20seed%3D%2739%27%20stitchTiles%3D%27stitch%27%2F%3E%3CfeColorMatrix%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.55%200%200%200%200%200.45%200%200%200%200%200.35%200.45%200%200%200%20-0.16%27%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url%28%23n%29%27%2F%3E%3C%2Fsvg%3E'),linear-gradient(165deg,#f7f2ea,#e9e0d4)", "--navy": "#2e0f1c", "--muted": "#6e6066", "--blue": "#3d1125", "--se-htx": "#2e0f1c", "--se-hsub": "#5d4a52", "--se-hsh": "rgba(255,245,225,.55)", "--se-dlg": "linear-gradient(rgba(255,252,246,0.4),rgba(255,249,240,0.4)),var(--se-bg)", "--se-fld": "rgba(255,255,255,.74)", "--se-fldb": "rgba(170,135,80,.40)", "--se-btn": "rgba(255,255,255,.62)", "--se-chip": "rgba(255,255,255,.62)", "--se-x": "rgba(255,255,255,.72)", "--se-hdl": "rgba(170,135,80,.55)", "--se-row": "rgba(255,255,255,.66)", "--se-rowb": "rgba(170,135,80,.30)", "--se-toast": "#3d1125", "--se-dedge": "rgba(222,190,128,.8)", "--se-focus": "rgba(200,160,90,.28)" }],
};
const THEME_VARS = [...new Set(Object.values(THEMES).flatMap((x) => Object.keys(x[2])))];
const DEF_SET = { background: "verlauf", image: "", dim: 40, theme: "klassisch" };
const BACKGROUNDS = {
  verlauf: ["Passend zum Design", "var(--se-bg)"],
  hellblau: ["Hellblau", "#e4f2fa"], mint: ["Mint", "#e6f5ea"], sand: ["Sand", "#f6efe1"],
  lavendel: ["Lavendel", "#eeeaf7"], grau: ["Grau", "#eceff2"], weiss: ["Wei\u00df", "#ffffff"],
};
const SVG = (p, sw = 2.6) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I_PLUS = SVG('<path d="M12 5v14M5 12h14"/>', 3);
const I_CHECK = SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 3);
const I_X = SVG('<path d="M6 6l12 12M18 6L6 18"/>', 2.6);
const I_BACK = SVG('<path d="M15 5l-7 7 7 7"/>', 2.6);
const I_GEAR = SVG('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>', 2);
const I_SLIDERS = SVG('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/>', 2.2);
const I_CAM = SVG('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/>', 2.2);
/* Foto auf handliche Gr\u00f6\u00dfe bringen (max. 1280 px, JPEG) */
async function shrinkImage(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Bild konnte nicht gelesen werden")); i.src = url; });
    const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    let out = c.toDataURL("image/jpeg", 0.8);
    if (out.length > 1_400_000) out = c.toDataURL("image/jpeg", 0.6);
    return out;
  } finally { URL.revokeObjectURL(url); }
}
const I_LIST = SVG('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>', 2.2);
const EMPTY_ART = `<svg viewBox="0 0 120 120"><defs><linearGradient id="eg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ce39c"/><stop offset="1" stop-color="#2fb24c"/></linearGradient></defs>
<ellipse cx="60" cy="104" rx="38" ry="6" fill="rgba(16,36,58,.10)"/><path d="M22 44h76l-8 50a8 8 0 0 1-8 7H38a8 8 0 0 1-8-7z" fill="url(#eg)"/>
<path d="M40 44c0-14 9-24 20-24s20 10 20 24" fill="none" stroke="#10243a" stroke-width="5" stroke-linecap="round"/>
<path d="M22 44h76" stroke="#10243a" stroke-width="5" stroke-linecap="round"/><path d="M46 62v22M60 62v22M74 62v22" stroke="rgba(255,255,255,.7)" stroke-width="5" stroke-linecap="round"/></svg>`;
const BAG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M7 7V6a5 5 0 0 1 10 0v1h3l-1.2 14H5.2L4 7h3zm2 0h6V6a3 3 0 0 0-6 0v1z"/></svg>`;

// \u00dcbersetzungen f\u00fcr die Symbolsuche (Iconify sucht englisch)
const DICT = {
  tomate: "tomato", gurke: "cucumber", paprika: "bell pepper", zwiebel: "onion", knoblauch: "garlic", kartoffel: "potato",
  karotte: "carrot", moehre: "carrot", salat: "salad", kopfsalat: "lettuce", brokkoli: "broccoli", blumenkohl: "cauliflower",
  zucchini: "zucchini", aubergine: "eggplant", pilz: "mushroom", champignon: "mushroom", mais: "corn", erbse: "peas",
  bohne: "beans", kuerbis: "pumpkin", spinat: "spinach", lauch: "leek", porree: "leek", sellerie: "celery", ingwer: "ginger",
  chili: "chili", avocado: "avocado", radieschen: "radish", kohl: "cabbage", apfel: "apple", birne: "pear", banane: "banana",
  orange: "orange", zitrone: "lemon", limette: "lime", traube: "grapes", erdbeere: "strawberry", kirsche: "cherry",
  pfirsich: "peach", ananas: "pineapple", melone: "melon", wassermelone: "watermelon", mango: "mango", kiwi: "kiwi",
  heidelbeere: "blueberries", himbeere: "raspberry", pflaume: "plum", kokosnuss: "coconut", nuss: "nut", erdnuss: "peanut",
  mandel: "almond", walnuss: "walnut", brot: "bread", broetchen: "bread roll", toast: "toast", baguette: "baguette",
  brezel: "pretzel", croissant: "croissant", mehl: "flour", zucker: "sugar", salz: "salt", pfeffer: "pepper", oel: "oil",
  olivenoel: "olive oil", essig: "vinegar", reis: "rice", nudel: "pasta", spaghetti: "spaghetti", lasagne: "lasagna",
  lasagneplatte: "lasagna", haferflocke: "oats", muesli: "cereal", cornflake: "cereal", honig: "honey", marmelade: "jam",
  nutella: "chocolate spread", butter: "butter", margarine: "butter", milch: "milk", sahne: "cream", schmand: "cream",
  joghurt: "yogurt", quark: "yogurt", kaese: "cheese", gouda: "cheese", mozzarella: "cheese", parmesan: "cheese",
  ei: "egg", eier: "egg", fleisch: "meat", hackfleisch: "minced meat", hack: "minced meat", haehnchen: "chicken",
  huhn: "chicken", pute: "turkey", wurst: "sausage", wuerstchen: "sausage", salami: "salami", schinken: "ham",
  speck: "bacon", steak: "steak", schnitzel: "cutlet", fisch: "fish", lachs: "salmon", thunfisch: "tuna", garnele: "shrimp",
  pizza: "pizza", pommes: "french fries", burger: "burger", suppe: "soup", ketchup: "ketchup", senf: "mustard",
  mayonnaise: "mayonnaise", sosse: "sauce", sauce: "sauce", gewuerz: "spices", kraeuter: "herbs", basilikum: "basil",
  petersilie: "parsley", schokolade: "chocolate", keks: "cookie", kuchen: "cake", chips: "chips", bonbon: "candy",
  eis: "ice cream", popcorn: "popcorn", kaffee: "coffee", tee: "tea", kakao: "cocoa", wasser: "water bottle",
  mineralwasser: "water bottle", saft: "juice", orangensaft: "juice", cola: "soda", limo: "soda", bier: "beer", wein: "wine",
  sekt: "champagne", schnaps: "liquor", toilettenpapier: "toilet paper", klopapier: "toilet paper",
  kuechenrolle: "paper towel", taschentuch: "tissue", seife: "soap", shampoo: "shampoo", duschgel: "shower",
  zahnpasta: "toothpaste", zahnbuerste: "toothbrush", deo: "deodorant", creme: "cream tube", rasierer: "razor",
  windel: "diaper", waschmittel: "laundry", spuelmittel: "dish soap", spuelmaschinentab: "dishwasher", muellbeutel: "trash bag",
  schwamm: "sponge", batterie: "battery", gluehbirne: "light bulb", lampe: "lamp", kerze: "candle", hundefutter: "dog food",
  katzenfutter: "cat food", tierfutter: "pet food", medikament: "pill", tablette: "pill", pflaster: "bandage",
  vitamin: "vitamins", schraube: "screw", nagel: "nail", duebel: "screw", farbe: "paint bucket", pinsel: "paint brush",
  werkzeug: "tools", hammer: "hammer", saege: "saw", bohrer: "drill", kabel: "cable", klebeband: "tape", kleber: "glue",
  blume: "flower", pflanze: "plant", erde: "soil", duenger: "fertilizer", holz: "wood", kohle: "charcoal", grill: "grill",
  dose: "can", konserve: "can", tiefkuehl: "frozen", tofu: "tofu", wrap: "wrap", tortilla: "tortilla", sandwich: "sandwich",
};
const DICT_STEM = Object.fromEntries(Object.entries(DICT).map(([k, v]) => [stem(tokens(k)[0]), v]));
function iconTerm(name) {
  const t = tokens(name);
  for (let i = t.length - 1; i >= 0; i--) {
    const s = stem(t[i]);
    if (DICT_STEM[s]) return DICT_STEM[s];
    for (const k in DICT_STEM) if (k.length >= 4 && s.endsWith(k)) return DICT_STEM[k];  // Rispentomate -> tomate
  }
  return name;
}
const MONO = "fluent-emoji-high-contrast,game-icons,mdi,tabler,ph,material-symbols,icon-park-outline,healthicons,lucide,streamline,carbon,openmoji,noto";
async function searchIcons(term) {
  const base = "https://api.iconify.design/search?limit=48&query=" + encodeURIComponent(term);
  try {
    let r = await (await fetch(base + "&prefixes=" + MONO)).json();
    if (!r.icons || !r.icons.length) r = await (await fetch(base)).json();
    return r.icons || [];
  } catch (e) { return null; }
}
const iconImg = (id) => { const i = id.indexOf(":"); return `https://api.iconify.design/${id.slice(0, i)}/${id.slice(i + 1)}.svg`; };
async function fetchSvg(id) { const r = await fetch(iconImg(id)); if (!r.ok) throw new Error("Symbol nicht ladbar"); return r.text(); }

// ------------------------------------------------------------------ Stil
const CSS = `
:host{display:block;position:relative;--navy:#10243a;--muted:#5b6b7b;--se-line:#10243a;--blue:#1f74b8;--green:#2fb24c;--red:#e3231b;
  --se-t1:#6be684;--se-t2:#43cc5e;--se-t3:#2fb24c;--se-tb:rgba(0,80,30,.28);--se-tsh:rgba(20,110,50,.75);--se-tin:rgba(0,90,30,.18);--se-tx:#fff;--se-tts:rgba(0,60,20,.35);
  --se-htx:var(--navy);--se-dlg:#fff;--se-fld:#f7fafc;--se-fldb:#d6dee6;--se-btn:#f1f5f8;--se-chip:#f5f8fb;--se-x:#eef2f6;--se-hdl:#d3dbe3;--se-row:#fbfcfd;--se-rowb:#e3e9ef;--se-toast:rgba(16,36,58,.92);--se-dedge:transparent;--se-focus:rgba(63,166,230,.18);--se-hsub:var(--muted);--se-hsh:transparent;--se-ic:#1d8a36;--se-edge:transparent;--se-med:radial-gradient(circle at 35% 28%,rgba(255,255,255,.5),rgba(255,255,255,.1) 65%);--se-ntx:#fff;
  --se-s1:#c4e9f9;--se-s2:#8fd0ee;--se-sx:#10243a;--se-sb:rgba(16,36,58,.16);--se-ssh:rgba(31,116,184,.65);--se-sin:rgba(31,116,184,.18);--se-sg:linear-gradient(transparent,transparent);
  --se-sel1:#3fa6e6;--se-sel2:#1f74b8;--se-selx:#fff;
  --se-f1:#ff7466;--se-f2:#e3231b;--se-fsh:rgba(227,35,27,.85);
  --se-a1:#5fe079;--se-a2:#2fb24c;--se-ash:rgba(20,140,50,.9);--se-c1:#3fa6e6;--se-c2:#1f74b8;
  --se-n1:#ffd76e;--se-n2:#ffb636;--se-n3:#f0960c;--se-nic:#a65c00;--se-nts:rgba(110,55,0,.45);
  --se-bg:radial-gradient(circle at 12% 6%,rgba(132,203,234,.55),transparent 42%),radial-gradient(circle at 92% 26%,rgba(99,226,122,.30),transparent 38%),radial-gradient(circle at 40% 100%,rgba(255,196,140,.30),transparent 46%),linear-gradient(170deg,#f1f7fb,#f4f8f2);
  font-family:"Plus Jakarta Sans",Roboto,"Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
*{box-sizing:border-box;font-family:inherit;-webkit-tap-highlight-color:transparent}
button{font:inherit}
.bg{position:fixed;inset:0;z-index:0;pointer-events:none;background-size:cover;background-position:center}
.bg .dim{position:absolute;inset:0;background:#fff;opacity:0}
.wrap{position:relative;z-index:1;container-type:inline-size;padding:10px 8px 120px;color:var(--navy)}
.status{margin:0 6px 12px;padding:9px 14px;border-radius:14px;background:rgba(255,224,138,.92);color:#4a3600;font-size:14px;font-weight:600;
  box-shadow:0 6px 16px -10px rgba(120,80,0,.6);display:flex;align-items:center;gap:8px}
.status::before{content:"";width:9px;height:9px;border-radius:50%;background:#e0a100;box-shadow:0 0 0 4px rgba(224,161,0,.25)}
.err{padding:18px;border-radius:18px;background:#ffe3e1;color:#7a1410;font-weight:600}
/* L\u00e4den */
.storebar{position:relative;margin:0 0 6px}
.stores{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x proximity;padding:10px 6px 14px 6px;margin-right:60px;scrollbar-width:none;
  -webkit-overflow-scrolling:touch;mask-image:linear-gradient(90deg,#000 88%,transparent);-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent)}
.stores::-webkit-scrollbar{display:none}
.store{flex:0 0 auto;min-width:108px;height:56px;padding:0 20px;scroll-snap-align:start;border-radius:18px;position:relative;cursor:pointer;
  display:flex;align-items:center;justify-content:center;font-weight:750;font-size:16px;letter-spacing:-.01em;color:var(--se-sx);white-space:nowrap;
  background:var(--se-sg),linear-gradient(180deg,var(--se-s1) 0%,var(--se-s2) 100%);border:1px solid var(--se-sb);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.75),inset 0 0 0 1px var(--se-edge),inset 0 -3px 8px var(--se-sin),0 8px 18px -10px var(--se-ssh);
  user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:pan-x;transition:transform .15s,box-shadow .2s;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.store:active{transform:scale(.97)}
.store.sel{color:var(--se-selx);background:linear-gradient(180deg,var(--se-sel1) 0%,var(--se-sel2) 100%);border-color:rgba(0,0,0,.35);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 0 0 1px var(--se-edge),0 10px 24px -8px var(--se-ssh);transform:translateY(-1px)}
.store .cnt{margin-left:8px;min-width:24px;height:24px;border-radius:12px;background:var(--se-sel2);color:var(--se-selx);font-size:12.5px;font-weight:800;
  display:inline-flex;align-items:center;justify-content:center;padding:0 7px}
.store.sel .cnt{background:var(--se-selx);color:var(--se-sel2)}
.store .rv{position:absolute;top:-5px;right:-4px;width:14px;height:14px;border-radius:50%;background:#ffb020;border:2px solid #fff}
/* runde Kn\u00f6pfe */
.fab{border-radius:50%;border:none;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;
  background:linear-gradient(160deg,var(--se-f1) 0%,var(--se-f2) 70%);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -4px 10px rgba(0,0,0,.2),0 14px 26px -10px var(--se-fsh);
  transition:transform .15s}
.fab:active{transform:scale(.93)}
.fab svg{width:46%;height:46%}
.fab-store{position:absolute;right:4px;top:50%;transform:translateY(-55%);width:50px;height:50px}
.fab-store:active{transform:translateY(-55%) scale(.93)}
.fab-add{position:fixed;right:calc(20px + env(safe-area-inset-right));bottom:calc(22px + env(safe-area-inset-bottom));width:66px;height:66px;z-index:5}
/* Kopf */
.head{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;margin:4px 8px 14px}
.head h2{margin:0;font-size:27px;line-height:1.05;font-weight:800;letter-spacing:-.02em;color:var(--se-htx);text-shadow:0 1px 2px var(--se-hsh)}
.head .sub{font-size:14px;color:var(--se-hsub);font-weight:600;margin-top:4px;text-shadow:0 1px 2px var(--se-hsh)}
.head .r{display:flex;gap:8px;align-items:center;flex:0 0 auto}
.ibtn{height:40px;min-width:40px;border-radius:20px;border:1px solid rgba(16,36,58,.12);background:rgba(255,255,255,.72);color:var(--navy);
  display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:0 12px;font-weight:700;font-size:14px;cursor:pointer;
  box-shadow:0 4px 12px -6px rgba(16,36,58,.35);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.ibtn svg{width:20px;height:20px}
.ibtn.round{padding:0;width:40px}
.banner{margin:0 6px 14px;padding:14px 16px;border-radius:18px;background:rgba(255,255,255,.88);color:var(--navy);font-size:15px;line-height:1.4;
  border:1px solid rgba(224,161,0,.35);box-shadow:0 10px 24px -14px rgba(120,80,0,.6);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.banner .btns{display:flex;gap:8px;margin-top:10px}
/* Kacheln */
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(106px,1fr));gap:12px;padding:0 6px}
.tile{position:relative;min-height:132px;border-radius:24px;color:var(--se-tx);display:flex;flex-direction:column;align-items:center;justify-content:center;
  text-align:center;padding:12px 8px 10px;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:pan-y;cursor:pointer;overflow:hidden;
  background:linear-gradient(165deg,var(--se-t1) 0%,var(--se-t2) 50%,var(--se-t3) 100%);border:1px solid var(--se-tb);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.6),inset 0 0 0 1px var(--se-edge),inset 0 -12px 22px var(--se-tin),0 12px 24px -14px var(--se-tsh),0 2px 4px rgba(0,0,0,.08);
  transition:transform .2s cubic-bezier(.2,.8,.2,1),opacity .25s,filter .25s}
.tile::before{content:"";position:absolute;left:-20%;right:-20%;top:-55%;height:90%;border-radius:50%;
  background:radial-gradient(closest-side,rgba(255,255,255,.32),rgba(255,255,255,0));pointer-events:none}
.tile.press{transform:scale(.96)}
.tile.done{transform:scale(.92);filter:saturate(.35) brightness(1.05);opacity:.55}
.tile .ok{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;opacity:0;transform:scale(.6);transition:all .2s;pointer-events:none}
.tile .ok i{width:54px;height:54px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px -6px rgba(0,0,0,.4)}
.tile .ok svg{width:30px;height:30px}
.tile.done .ok{opacity:1;transform:scale(1)}
.med{width:50px;height:50px;border-radius:50%;flex:0 0 auto;margin-bottom:8px;display:flex;align-items:center;justify-content:center;position:relative;
  background:var(--se-med);
  box-shadow:inset 0 2px 3px rgba(255,255,255,.55),inset 0 -3px 6px rgba(0,70,20,.25),0 3px 8px -2px rgba(0,70,20,.35)}
.med .icw{filter:drop-shadow(0 1px 0 rgba(255,255,255,.65)) drop-shadow(0 -1px 0 rgba(0,60,15,.35));display:flex}
.ic{width:28px;height:28px;background:var(--se-ic);-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;
  -webkit-mask-position:center;mask-position:center}
.tile .nm{position:relative;font-size:15px;font-weight:700;letter-spacing:-.01em;line-height:1.18;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;
  overflow:hidden;hyphens:auto;-webkit-hyphens:auto;overflow-wrap:anywhere;max-width:100%;text-shadow:0 1px 1px var(--se-tts)}
.tile .qt{position:relative;margin-top:6px;font-size:12.5px;font-weight:750;line-height:1;padding:5px 10px;border-radius:999px;
  background:rgba(255,255,255,.22);border:1px solid rgba(255,255,255,.4);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.tile .st{position:relative;font-size:10.5px;margin-top:6px;opacity:.88;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.tile .med.ph.item{cursor:inherit}
.tile .med.ph{z-index:2;cursor:zoom-in;overflow:visible;background:#fff;border:2.5px solid #fff;box-shadow:0 4px 12px -4px rgba(0,40,10,.6)}
.tile .med.ph img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%}
.tile .med.ph.load{background:rgba(255,255,255,.55)}
.tile .med.ph .cam{position:absolute;right:-6px;bottom:-4px;width:22px;height:22px;border-radius:50%;background:#1f74b8;color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid #fff}
.tile .med.ph .cam svg{width:12px;height:12px}
.phbox{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.phbtn{display:inline-flex;align-items:center;gap:8px;cursor:pointer}
.phbtn svg{width:20px;height:20px}
.phprev{position:relative;width:110px;height:110px;border-radius:18px;overflow:hidden;border:1px solid #d6dee6;background:#f1f5f8}
.phprev img{width:100%;height:100%;object-fit:cover;display:block;cursor:zoom-in}
.phprev button{position:absolute;top:6px;right:6px;width:30px;height:30px;border-radius:50%;border:none;background:rgba(16,36,58,.75);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center}
.phprev button svg{width:16px;height:16px}
.pv{position:fixed;inset:0;z-index:60;background:rgba(6,14,24,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;animation:fin .2s}
.pv img{max-width:100%;max-height:78vh;border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,.5)}
.pv .cap{color:#fff;margin-top:14px;font-weight:700;font-size:17px;text-align:center}
.pv .cap small{display:block;font-weight:600;opacity:.75;font-style:italic;margin-top:4px}
.pv .x{position:absolute;top:calc(14px + env(safe-area-inset-top));right:14px;background:rgba(255,255,255,.18);color:#fff}
.tile .nt{position:relative;margin-top:5px;font-size:12px;font-weight:650;font-style:italic;line-height:1.2;max-width:100%;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;background:rgba(255,255,255,.92);color:var(--se-t3);border-radius:10px;padding:3px 8px}
.khead{display:flex;align-items:center;gap:12px;margin:2px 0 6px}
.khead .mini{width:48px;height:48px;border-radius:50%;flex:0 0 auto;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(165deg,var(--se-t1),var(--se-t3));box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 0 0 1px var(--se-edge)}
.khead .mini .ic{width:28px;height:28px;background:var(--se-tx)}
.khead .kn{font-size:21px;font-weight:800;letter-spacing:-.01em}
.khead .ks{font-size:12.5px;color:var(--muted);font-weight:600;margin-top:2px}
.dlg.compact #q,.dlg.compact #res{display:none}
.tile.neu{color:var(--se-ntx);background:linear-gradient(165deg,var(--se-n1) 0%,var(--se-n2) 50%,var(--se-n3) 100%);border-color:rgba(130,70,0,.32);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.6),inset 0 -12px 22px rgba(140,70,0,.18),0 12px 24px -14px rgba(170,90,0,.8),0 2px 4px rgba(60,30,0,.08)}
.tile.neu .ic{background:var(--se-nic)}
.tile.neu .nm{text-shadow:0 1px 1px var(--se-nts)}
.tile.neu .qt{border-color:rgba(255,255,255,.55);background:rgba(255,255,255,.3)}
.tile.neu .nt{color:var(--se-nic)}
.tile.neu .med{box-shadow:inset 0 2px 3px rgba(255,255,255,.55),inset 0 -3px 6px rgba(120,60,0,.25),0 3px 8px -2px rgba(120,60,0,.35)}
.finish-space{height:96px}
.finish{position:fixed;left:0;right:0;bottom:calc(18px + env(safe-area-inset-bottom));display:flex;justify-content:center;z-index:6;pointer-events:none}
.finish .b{pointer-events:auto;display:inline-flex;align-items:center;gap:10px;padding:15px 30px;font-size:17px;border-radius:999px;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 0 0 1px var(--se-edge),0 14px 30px -10px var(--se-ash)}
.finish .b svg{width:20px;height:20px}
.famt.small input.t{font-size:19px}
.famt{display:flex;align-items:center;gap:10px}.famt input.t{font-size:26px;font-weight:800;text-align:right}.famt span{font-size:24px;font-weight:800}
.legend{margin:-6px 8px 12px;font-size:13px;font-weight:650;color:var(--se-hsub);text-shadow:0 1px 2px var(--se-hsh);display:flex;align-items:center;gap:8px}
.legend i{width:14px;height:14px;border-radius:5px;flex:0 0 auto;background:linear-gradient(165deg,var(--se-n1),var(--se-n3))}
.themes{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.th{border:2px solid var(--se-fldb);border-radius:18px;padding:8px;cursor:pointer;background:var(--se-fld);transition:border .15s,box-shadow .15s}
.th.on{border:3px solid var(--se-c2);box-shadow:0 0 0 4px rgba(0,0,0,.06);padding:7px}
.th .pv2{height:58px;border-radius:12px;position:relative;overflow:hidden;display:flex;gap:6px;padding:8px;align-items:stretch}
.th .pv2 i{flex:1;border-radius:10px;display:block}
.th .tn{font-size:13px;font-weight:800;margin-top:7px;color:var(--navy);line-height:1.2}
.forall{display:flex;gap:10px;align-items:flex-start;margin-top:18px;font-size:14px;font-weight:650;color:var(--navy);line-height:1.35;cursor:pointer}
.forall input{width:20px;height:20px;flex:0 0 auto;accent-color:var(--se-c2);margin-top:1px}
.th .tn small{display:block;font-weight:600;color:var(--muted);font-size:11.5px}
.chips.radio .chip.on::before{content:"\u25cf";font-size:11px}
.tile .pend{position:absolute;top:8px;right:8px;background:linear-gradient(160deg,#ff7466,#e3231b);color:#fff;border-radius:999px;font-size:10px;padding:3px 7px;
  font-weight:800;box-shadow:0 4px 10px -4px rgba(227,35,27,.9)}
.empty{padding:36px 16px;text-align:center;color:var(--se-hsub);text-shadow:0 1px 2px var(--se-hsh);font-size:16px;font-weight:600}
.empty svg{width:120px;height:120px;display:block;margin:0 auto 12px}
/* Hinweis unten */
.toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom));background:var(--se-toast);color:#fff;box-shadow:inset 0 0 0 1px var(--se-dedge),0 10px 24px -10px rgba(0,0,0,.5);
  border-radius:999px;padding:10px 10px 10px 18px;display:flex;gap:12px;align-items:center;z-index:20;font-size:14.5px;font-weight:600;max-width:92vw;
  box-shadow:0 14px 30px -10px rgba(0,0,0,.5);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);animation:tin .25s ease-out}
@keyframes tin{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}
.toast button{font-weight:800;background:#fff;border:none;color:var(--navy);cursor:pointer;border-radius:999px;padding:8px 14px}
/* Dialoge */
.ov{position:fixed;inset:0;background:rgba(10,24,40,.45);z-index:30;display:flex;align-items:flex-end;justify-content:center;
  backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);animation:fin .2s}
@keyframes fin{from{opacity:0}to{opacity:1}}
@keyframes up{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}
.dlg{background:var(--se-dlg);color:var(--navy);border-top:1px solid var(--se-dedge);width:100%;max-width:580px;max-height:92vh;overflow:auto;border-radius:28px 28px 0 0;
  padding:8px 20px calc(20px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.25),inset 0 1px 0 rgba(255,255,255,.7);animation:up .25s cubic-bezier(.2,.8,.2,1)}
.handle{width:42px;height:5px;border-radius:3px;background:var(--se-hdl);margin:4px auto 14px}
@media (min-width:700px){.ov{align-items:center}.dlg{border-radius:28px}}
.dlg h3{margin:0 0 6px;font-size:22px;font-weight:800;letter-spacing:-.02em;display:flex;justify-content:space-between;align-items:center;gap:10px}
.dlg .lead{color:var(--muted);font-size:14.5px;margin:0 0 14px;line-height:1.45}
.dlg h4{margin:20px 0 10px;font-size:14px;font-weight:750;color:var(--muted)}
.x{width:36px;height:36px;border-radius:50%;border:none;background:var(--se-x);box-shadow:inset 0 0 0 1px var(--se-dedge);color:var(--navy);cursor:pointer;display:flex;align-items:center;justify-content:center;flex:0 0 auto}
.x svg{width:18px;height:18px}
.dlg input.t{width:100%;font-size:17px;padding:13px 16px;border:1.5px solid var(--se-fldb);border-radius:16px;background:var(--se-fld);color:var(--navy);outline:none;transition:border .15s,box-shadow .15s}
.dlg input.t:focus{border-color:var(--se-c1);box-shadow:0 0 0 4px var(--se-focus);background:#fff}
.res{margin-top:10px;display:flex;flex-direction:column;gap:8px}
.row{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1.5px solid var(--se-rowb);border-radius:16px;cursor:pointer;background:var(--se-row);transition:border .15s,background .15s}
.row.sel{border-color:var(--se-a2);background:color-mix(in srgb,var(--se-a1) 12%,#fff)}
.row .mini{width:38px;height:38px;border-radius:50%;flex:0 0 auto;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(165deg,var(--se-t1),var(--se-t3));box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 0 0 1px var(--se-edge)}
.row .mini .ic{width:22px;height:22px;background:var(--se-tx)}
.row .rn{flex:1;font-size:16px;font-weight:700;min-width:0}
.row .rs{font-size:12px;color:var(--muted);font-weight:600;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row .on{font-size:11.5px;background:color-mix(in srgb,var(--se-a1) 16%,#fff);color:var(--se-a2);border-radius:999px;padding:4px 9px;white-space:nowrap;font-weight:750}
.row.new{border-style:dashed;font-weight:750;color:var(--blue);justify-content:center}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{border:1.5px solid var(--se-fldb);border-radius:14px;padding:10px 14px;background:var(--se-chip);color:var(--navy);font-weight:700;font-size:15px;cursor:pointer;user-select:none;
  display:inline-flex;align-items:center;gap:6px;transition:all .15s}
.chip.on{background:linear-gradient(180deg,var(--se-c1),var(--se-c2));color:#fff;border-color:transparent;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 0 0 1px var(--se-edge),0 6px 14px -8px var(--se-c2)}
.chip.on::before{content:"\u2713";font-weight:900}
.qty{display:flex;align-items:center;gap:10px;margin:6px 0}
.qty button{width:50px;height:50px;border-radius:50%;border:1px solid var(--se-sb);background:var(--se-sg),linear-gradient(180deg,var(--se-s1),var(--se-s2));font-size:26px;font-weight:700;
  cursor:pointer;color:var(--se-sx);flex:0 0 auto;box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 4px 10px -6px var(--se-ssh)}
.qty input{width:100px;text-align:center;font-size:21px;font-weight:750;padding:11px 4px;border:1.5px solid var(--se-fldb);border-radius:16px;background:var(--se-fld);color:var(--navy)}
.qty select{font-size:16px;font-weight:650;padding:12px 8px;border:1.5px solid #d6dee6;border-radius:16px;background:#f7fafc;color:var(--navy)}
.qsrc{font-size:12.5px;color:var(--muted);margin-top:4px;font-weight:600}
.icons{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:8px;max-height:200px;overflow:auto;padding:2px}
.icons .ico{aspect-ratio:1;border:2px solid transparent;border-radius:16px;display:flex;align-items:center;justify-content:center;cursor:pointer;
  background:linear-gradient(165deg,var(--se-t1),var(--se-t3))}
.icons .ico img{width:58%;height:58%;filter:brightness(0) invert(1)}
.icons .ico.on{border-color:var(--navy);box-shadow:0 0 0 3px rgba(63,166,230,.35)}
.icons .ico.none{background:#eef2f6;color:var(--muted);font-size:12px;font-weight:700}
.icons .hint{grid-column:1/-1}
.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
.actions .b{flex:1 1 auto}
.b{font-weight:750;font-size:15.5px;border:1px solid var(--se-fldb);border-radius:16px;padding:13px 16px;background:var(--se-btn);color:var(--navy);cursor:pointer;min-height:48px}
.b.yes{background:linear-gradient(170deg,var(--se-a1),var(--se-a2));color:#fff;border-color:transparent;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 0 0 1px var(--se-edge),0 10px 20px -10px var(--se-ash)}
.b.blue{background:linear-gradient(180deg,var(--se-c1),var(--se-c2));color:#fff;border-color:transparent}
.b.danger{background:#fff0ef;color:#b0170f;border-color:#f5c6c2}
.b:disabled{opacity:.45;cursor:default}
.hint{font-size:13px;color:var(--muted);margin-top:8px;line-height:1.4}
.prow{padding:12px 0;border-bottom:1px solid #edf1f4}
.prow .pn{font-weight:800;margin-bottom:10px;font-size:17px}
.sw{display:grid;grid-template-columns:repeat(auto-fill,minmax(82px,1fr));gap:10px}
.sw .c{height:64px;border-radius:16px;border:2px solid var(--se-fldb);display:flex;align-items:flex-end;justify-content:center;font-size:12px;font-weight:700;padding-bottom:6px;cursor:pointer;color:var(--navy)}
.sw .c.on{border:3px solid var(--se-c2);box-shadow:0 0 0 4px rgba(63,166,230,.2)}
input[type=range]{width:100%;accent-color:var(--se-c2)}
/* Pr\u00fcfliste */
.prog{height:10px;border-radius:5px;background:#e8eef3;overflow:hidden;margin:6px 0 4px}
.prog i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,var(--se-c1),var(--se-a1));transition:width .3s}
.tabs{display:flex;gap:6px;background:#eef2f6;border-radius:14px;padding:4px;margin:12px 0 10px}
.tabs button{flex:1;border:none;background:none;border-radius:11px;padding:9px;font-weight:750;color:var(--muted);cursor:pointer}
.tabs button.on{background:#fff;color:var(--navy);box-shadow:0 2px 6px rgba(0,0,0,.1)}
.rlist{display:flex;flex-direction:column;gap:8px;max-height:46vh;overflow:auto;padding:2px}
.rrow{display:flex;align-items:center;gap:12px;padding:8px 8px 8px 10px;border-radius:16px;background:#f8fafc;border:1.5px solid #e6ecf1}
.rrow .rn{flex:1;min-width:0;font-weight:700;font-size:15.5px}
.seg{display:flex;gap:6px;flex:0 0 auto}
.seg button{width:46px;height:42px;border-radius:12px;border:1.5px solid var(--se-fldb);background:var(--se-fld);color:#8a99a8;cursor:pointer;display:flex;align-items:center;justify-content:center}
.seg button svg{width:20px;height:20px}
.seg button.y.on{background:linear-gradient(170deg,var(--se-a1),var(--se-a2));border-color:transparent;color:#fff}
.seg button.n.on{background:linear-gradient(170deg,#ff8a7f,#e3231b);border-color:transparent;color:#fff}
.sticky{position:sticky;bottom:calc(-20px - env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(255,255,255,0),#fff 22%);padding-top:14px;margin-top:6px}
.link{background:none;border:none;color:var(--blue);font-weight:750;cursor:pointer;padding:6px 0;font-size:14px}
/* Neue Artikel \u2013 Stapel */
.pcount{display:flex;align-items:center;gap:12px;margin:2px 0 14px;font-size:13.5px;font-weight:750;color:var(--muted)}
.pcount .prog{flex:1;margin:0}
.stack{position:relative;margin:8px 0 4px;padding-bottom:18px}
.scard{position:relative;background:#fff;border:1.5px solid #e3e9ef;border-radius:24px;padding:16px;box-shadow:0 18px 30px -20px rgba(16,36,58,.55)}
.scard.ghost{position:absolute;left:0;right:0;top:0;bottom:18px;padding:0;pointer-events:none}
.scard.g1{transform:translateY(9px) scale(.96);opacity:.75;z-index:0}
.scard.g2{transform:translateY(18px) scale(.92);opacity:.45;z-index:0}
.scard.top{z-index:1;animation:cin .28s cubic-bezier(.2,.8,.2,1)}
.scard.out{transition:transform .26s ease-in,opacity .26s;transform:translateX(115%) rotate(7deg);opacity:0}
.scard.out.left{transform:translateX(-115%) rotate(-7deg)}
@keyframes cin{from{transform:translateY(16px) scale(.96);opacity:.4}to{transform:none;opacity:1}}
.phead{display:flex;align-items:center;gap:14px;margin:-16px -16px 6px;padding:16px;border-radius:22px 22px 0 0;color:var(--se-tx);
  background:linear-gradient(165deg,var(--se-t1) 0%,var(--se-t2) 50%,var(--se-t3) 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),inset 0 -12px 22px var(--se-tin)}
.phead .med{margin:0;width:56px;height:56px}
.phead .ic{background:var(--se-ic)}
.phead .pn{flex:1;min-width:0}
.phead input{width:100%;font:inherit;font-size:20px;font-weight:800;letter-spacing:-.01em;color:#fff;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.45);
  border-radius:12px;padding:7px 10px;outline:none;text-shadow:0 1px 1px var(--se-tts)}
.phead input:focus{background:rgba(255,255,255,.28)}
.phead .ps{margin-top:6px;font-size:13px;font-weight:700;opacity:.95}
.sim{display:flex;flex-direction:column;gap:8px}
.sim .row{padding:8px 10px}
.sim .row .rn{font-size:15px}
.sim .row .go{font-size:12.5px;font-weight:750;color:var(--blue);white-space:nowrap}
@container (min-width:640px){
  .grid{grid-template-columns:repeat(auto-fill,minmax(156px,1fr));gap:16px}
  .tile{min-height:172px;border-radius:28px}.med{width:64px;height:64px}.ic{width:36px;height:36px}
  .tile .nm{font-size:19px}.tile .qt{font-size:14px}.tile .st{font-size:12px}
  .store{height:64px;min-width:140px;font-size:19px;padding:0 26px}
  .head h2{font-size:34px}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}

`;

// ------------------------------------------------------------------ Karte
class SmartEinkaufCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    if (!document.getElementById("se-font")) {
      const l = document.createElement("link"); l.id = "se-font"; l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap";
      document.head.appendChild(l);
    }
    this._srv = lsGet(LS_CACHE, null);
    this._queue = lsGet(LS_QUEUE, []);
    const ic = lsGet(LS_ICONS, { rev: -1, icons: {} });
    this._icons = ic.icons; this._iconRev = ic.rev;
    this._storeId = sessionStorage.getItem(SS_STORE) || null;
    this._recent = {};          // lokale R\u00fcckg\u00e4ngig-Infos
    this._done = new Set();     // gerade abgehakte Kacheln (Animation)
    this._dismissed = new Set();
    this._dlg = null; this._confirm = null; this._toast = null;
    this._lastScroll = 0;
    this._onScroll = () => { this._lastScroll = Date.now(); };
    this._rebuild();
  }

  setConfig(cfg) { this._cfg = Object.assign({ pending_popup: true }, cfg || {}); }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: "full", rows: "auto" }; }
  static getStubConfig() { return {}; }

  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    if (first) { this._applyLang(); this._initDom(); this._connect(); }
    else if (this._applyLang()) this._render();
    const online = this._online();
    if (online !== this._lastOnline) { this._lastOnline = online; this._render(); }
    if (online && this._queue.length && !this._flushing) this._flush();
  }
  connectedCallback() {
    if (this._hass && !this._unsub && !this._subscribing) this._connect();
    // alle scrollenden Eltern beobachten (auch \u00fcber Shadow-DOM-Grenzen), damit Scrollen nie als Tippen z\u00e4hlt
    this._scrollers = [];
    let n = this.parentNode || this.host;
    while (n) {
      if (n.addEventListener) { n.addEventListener("scroll", this._onScroll, { passive: true }); this._scrollers.push(n); }
      n = n.parentNode || n.host;
    }
    window.addEventListener("scroll", this._onScroll, { passive: true });
    if (!this._onVis) this._onVis = () => {
      if (document.visibilityState === "hidden") { this._hiddenAt = Date.now(); return; }
      if (this._hiddenAt && Date.now() - this._hiddenAt > 60000) { this._finishLater = new Set(); setTimeout(() => this._maybeAskFinish(), 800); }
      this._hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", this._onVis);
    if (this._s && !this._dlg) setTimeout(() => this._maybeAskFinish(), 800);   // Seite erneut ge\u00f6ffnet
  }
  disconnectedCallback() {
    if (this._onVis) document.removeEventListener("visibilitychange", this._onVis);
    this._finishLater = new Set();
    if (this._unsub) { this._unsub(); this._unsub = null; }
    for (const n of this._scrollers || []) n.removeEventListener("scroll", this._onScroll);
    window.removeEventListener("scroll", this._onScroll);
  }

  _online() { return !!(this._hass && this._hass.connected !== false && navigator.onLine !== false); }

  async _connect() {
    this._subscribing = true;
    try {
      this._unsub = await this._hass.connection.subscribeMessage((m) => this._onSnap(m), { type: "smart_einkauf/subscribe" });
      this._error = null;
    } catch (e) {
      this._error = e && e.code === "unknown_command"
        ? t("Die Integration \u201eSmart Einkauf\u201c ist nicht eingerichtet (Einstellungen \u2192 Ger\u00e4te & Dienste \u2192 Integration hinzuf\u00fcgen).")
        : null;
      if (this._error) this._render();
    }
    this._subscribing = false;
  }

  _onSnap(snap) {
    this._srv = snap;
    lsSet(LS_CACHE, snap);
    if (snap.icon_rev !== this._iconRev) this._loadIcons(snap.icon_rev);
    this._rebuild();
    this._applyLang();
    if (this._storeId && !snap.stores.some((s) => s.id === this._storeId)) this._setStore(null);
    this._render();
    this._maybePending();
    if (!this._askedOpen) { this._askedOpen = true; setTimeout(() => this._maybeAskFinish(), 800); }
    if (this._dlg && this._dlg.type === "add") this._renderAddResults();
    if (this._dlg && this._dlg.type === "pending") {
      const d = this._dlg;
      for (const id of this._pendingIds()) if (!d.ids.includes(id)) d.ids.push(id);
      this._pendCount();
    }
  }

  async _loadIcons(rev) {
    if (this._iconLoading === rev) return;
    this._iconLoading = rev;
    try {
      const r = await this._hass.callWS({ type: "smart_einkauf/icons" });
      this._icons = r.icons; this._iconRev = r.icon_rev;
      lsSet(LS_ICONS, { rev: r.icon_rev, icons: r.icons });
      this._render();
    } catch (e) { /* sp\u00e4ter erneut */ }
    this._iconLoading = null;
  }

  // ------------------------------------------------- Zustand + Operationen
  _rebuild() {
    const s = this._srv ? clone(this._srv) : null;
    if (s) for (const o of this._queue) this._apply(s, o);
    this._s = s;
  }
  _apply(s, o) {
    const d = o.data, L = s.list;
    switch (o.op) {
      case "check": { delete L[d.item_id]; const st = s.stores.find((x) => x.id === d.store_id); if (st) st.finish_pending = Math.max(st.finish_pending || 0, d.ts || 0); break; }
      case "remove_from_list": delete L[d.item_id]; break;
      case "finish_shopping": { const st = s.stores.find((x) => x.id === d.store_id); if (st) st.finish_pending = null; break; }
      case "set_cost_transfer": s.settings = Object.assign({}, s.settings, { finish_button: !!d.enabled }); break;
      case "undo_check": case "restore_entry": if (d.entry || d._entry) L[d.item_id] = clone(d.entry || d._entry); break;
      case "set_amounts": {
        if (!d.amounts.length) { delete L[d.item_id]; break; }
        const old = L[d.item_id], e = { amounts: clone(d.amounts), added: Date.now() / 1000 };
        const note = d.note !== undefined ? d.note : old && old.note;
        if (note) e.note = note;
        L[d.item_id] = e; break;
      }
      case "add_to_list": {
        const e = L[d.item_id] || (L[d.item_id] = { amounts: [], added: Date.now() / 1000 });
        if (d.note) e.note = d.note;
        const src = d.source || "manuell", ex = e.amounts.find((a) => a.unit === d.unit && a.source === src);
        if (ex) ex.qty = Math.round((ex.qty + d.qty) * 1000) / 1000; else e.amounts.push({ qty: d.qty, unit: d.unit, source: src });
        break;
      }
    }
  }
  async _op(op, data = {}, { optimistic = true, needOnline = false } = {}) {
    const o = { op, data, op_id: uid() };
    if (!this._online()) {
      if (needOnline) { this._showToast(t("Daf\u00fcr wird eine Verbindung ben\u00f6tigt.")); return undefined; }
      this._queue.push(o); lsSet(LS_QUEUE, this._queue);
      if (this._s && optimistic) { this._apply(this._s, o); this._render(); }
      return null;
    }
    if (this._s && optimistic) { this._apply(this._s, o); this._render(); }
    try {
      const r = await this._hass.callWS({ type: "smart_einkauf/op", op, data, op_id: o.op_id });
      return r.result;
    } catch (e) {
      if (!this._online() || (e && (e.code === 3 || e.code === "ERR_CONNECTION_LOST"))) {
        if (needOnline) { this._showToast(t("Daf\u00fcr wird eine Verbindung ben\u00f6tigt.")); return undefined; }
        this._queue.push(o); lsSet(LS_QUEUE, this._queue); return null;
      }
      this._showToast(t("Fehler: ") + ((e && e.message) || e));
      this._rebuild(); this._render();
      return undefined;
    }
  }
  async _flush() {
    this._flushing = true;
    while (this._queue.length && this._online()) {
      const o = this._queue[0];
      try { await this._hass.callWS({ type: "smart_einkauf/op", op: o.op, data: o.data, op_id: o.op_id }); }
      catch (e) { if (!this._online() || (e && e.code === 3)) break; /* ung\u00fcltig -> verwerfen */ }
      this._queue.shift(); lsSet(LS_QUEUE, this._queue);
    }
    this._flushing = false;
    this._rebuild(); this._render();
  }

  // -------------------------------------------------------- Ableitungen
  _storesSorted() {
    const st = this._s.stores.map((s, i) => ({ ...s, _i: i }));
    // Besuche der letzten 3 Monate zuerst, bei Gleichstand die eigene Reihenfolge
    return st.sort((a, b) => (b.visits90 || 0) - (a.visits90 || 0) || a._i - b._i);
  }
  _countFor(storeId) {
    let n = 0;
    for (const id in this._s.list) { const it = this._s.items[id]; if (it && it.stores.includes(storeId)) n++; }
    return n;
  }
  _visible() {
    const s = this._s, ids = Object.keys(s.list).filter((id) => s.items[id]);
    if (!this._storeId) return ids.sort((a, b) => s.items[a].name.localeCompare(s.items[b].name, "de"));
    const st = s.stores.find((x) => x.id === this._storeId);
    const pos = new Map(st.order.map((id, i) => [id, i]));
    return ids.filter((id) => s.items[id].stores.includes(this._storeId))
      .sort((a, b) => (pos.has(a) ? pos.get(a) : -1) - (pos.has(b) ? pos.get(b) : -1) || s.items[a].name.localeCompare(s.items[b].name, "de"));
  }
  _iconStyle(id) {
    const svg = this._icons[id] || BAG, u = svgUrl(svg);
    return `-webkit-mask-image:url('${u}');mask-image:url('${u}')`;
  }
  _storeNames(ids) { return ids.map((i) => (this._s.stores.find((s) => s.id === i) || {}).name).filter(Boolean).join(", "); }

  // ---------------------------------------------------------- Darstellung
  _initDom() {
    this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="bg" id="bg"><div class="dim"></div></div><div class="wrap" lang="de"><div id="main"></div></div><div id="toast"></div><div id="dlg"></div><div id="cfm"></div><div id="pv"></div>`;
    this._main = this.shadowRoot.getElementById("main");
    this._dlgEl = this.shadowRoot.getElementById("dlg");
    this._cfmEl = this.shadowRoot.getElementById("cfm");
    this._toastEl = this.shadowRoot.getElementById("toast");
    this._bgEl = this.shadowRoot.getElementById("bg");
    const root = this.shadowRoot;
    root.addEventListener("pointerdown", (e) => this._down(e));
    root.addEventListener("click", (e) => this._click(e));
    root.addEventListener("contextmenu", (e) => { if (e.target.closest(".tile,.store")) e.preventDefault(); });
    root.addEventListener("input", (e) => this._input(e));
    root.addEventListener("change", (e) => this._input(e));
    root.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.target.id === "q" || e.target.id === "note")) this._addEnter(); });
    root.addEventListener("wheel", (e) => {
      const bar = e.target.closest(".stores");
      if (bar && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { bar.scrollLeft += e.deltaY; e.preventDefault(); }
    }, { passive: false });
    this._render();
  }

  _render() {
    if (!this._main) return;
    if (this._gesture) { this._dirty = true; return; }
    const s = this._s;
    if (this._error) { this._main.innerHTML = `<div class="err">${esc(this._error)}</div>`; return; }
    if (!s) { this._main.innerHTML = `<div class="empty">${EMPTY_ART}${t("Lade Einkaufsliste \u2026")}</div>`; return; }
    if (!this._dlg || this._dlg.type !== "settings") this._applyBg(this._eff());
    const scroll = this._main.querySelector(".stores")?.scrollLeft || 0;
    const sel = this._storeId, total = Object.keys(s.list).length;
    let h = "";
    if (!this._online() || this._queue.length)
      h += `<div class="status">${this._online() ? t("Synchronisiere \u2026") : "Offline"}${this._queue.length ? t(" \u2013 {0} \u00c4nderung(en) warten", this._queue.length) : t(" \u2013 \u00c4nderungen werden gespeichert")}</div>`;
    h += `<div class="storebar"><div class="stores">`;
    for (const st of this._storesSorted()) {
      const n = this._countFor(st.id);
      h += `<div class="store ${st.id === sel ? "sel" : ""}" data-store="${st.id}">${esc(st.name)}${n ? `<span class="cnt">${n}</span>` : ""}${st.review && st.review.open ? `<span class="rv" title="${t("Artikel noch nicht vollst\u00e4ndig gepr\u00fcft")}"></span>` : ""}</div>`;
    }
    h += `</div><button class="fab fab-store" data-act="newstore" title="${t("Laden anlegen")}" aria-label="${t("Laden anlegen")}">${I_PLUS}</button></div>`;
    const vis = this._visible();
    const gear = `<button class="ibtn round" data-act="settings" title="${t("Einstellungen")}" aria-label="${t("Einstellungen")}">${I_GEAR}</button>`;
    if (sel) {
      const st = s.stores.find((x) => x.id === sel);
      h += `<div class="head"><div><h2>${esc(st.name)}</h2><div class="sub">${vis.length ? t("{0} Artikel offen \u00b7 tippen zum Abhaken", vis.length) : t("Alles erledigt")}</div></div>
        <span class="r"><button class="ibtn" data-act="overview">${I_BACK}${t("Alle")}</button>${gear}</span></div>`;
      for (const r of s.resort.filter((r) => r.store_id === sel && s.items[r.item_id])) {
        const after = r.before && s.items[r.before] ? t("vor \u201e{0}\u201c", esc(s.items[r.before].name))
          : r.after && s.items[r.after] ? t("nach \u201e{0}\u201c", esc(s.items[r.after].name)) : t("an den Anfang");
        h += `<div class="banner">${t("\u201e<b>{0}</b>\u201c wurde mehrfach an anderer Stelle abgehakt. Neu einsortieren ({1})?", esc(s.items[r.item_id].name), after)}
          <div class="btns"><button class="b yes" data-act="resort" data-id="${r.item_id}" data-v="1">${t("Ja, neu sortieren")}</button><button class="b" data-act="resort" data-id="${r.item_id}" data-v="0">${t("Nein")}</button></div></div>`;
      }
    } else {
      h += `<div class="head"><div><h2>${t("Einkaufsliste")}</h2><div class="sub">${total ? t("{0} Artikel offen \u00b7 Laden w\u00e4hlen zum Einkaufen", total) : t("Nichts zu kaufen")}</div></div><span class="r">${gear}</span></div>`;
    }
    if (!vis.length) h += `<div class="empty">${EMPTY_ART}${sel ? t("F\u00fcr diesen Laden ist nichts auf der Liste.") : t("Die Liste ist leer.<br>Tippe unten rechts auf + .")}</div>`;
    const ord = sel ? new Set((s.stores.find((x) => x.id === sel) || { order: [] }).order) : null;
    if (sel && vis.some((id) => !ord.has(id))) h += `<div class="legend"><i></i>${t("Noch ohne feste Position \u2013 wird beim Abhaken eingelernt")}</div>`;
    h += `<div class="grid">`;
    const photos = this._mediaPhotos();
    for (const id of vis) {
      const it = s.items[id];
      const pid = s.list[id].photo, ipid = !pid && photos ? it.photo : null;
      const img = (p) => this._photos && this._photos.get(p) ? `<img src="${this._photos.get(p)}" alt="">` : "";
      h += `<div class="tile ${this._done.has(id) ? "done" : ""} ${ord && !ord.has(id) ? "neu" : ""}" data-tile="${id}">
        ${pid ? `<div class="med ph ${img(pid) ? "" : "load"}" data-act="photo" data-photo="${esc(pid)}" data-id="${id}">${img(pid)}<span class="cam">${I_CAM}</span></div>`
          : ipid ? `<div class="med ph item ${img(ipid) ? "" : "load"}" data-photo="${esc(ipid)}">${img(ipid)}</div>`
          : `<div class="med"><div class="icw"><div class="ic" style="${this._iconStyle(id)}"></div></div></div>`}
        <div class="nm">${esc(it.name)}</div><div class="qt">${esc(amountText(s.list[id]))}</div>
        ${s.list[id].note ? `<div class="nt">${esc(s.list[id].note)}</div>` : ""}
        ${!sel ? `<div class="st">${esc(this._storeNames(it.stores))}</div>` : ""}
        ${it.pending || !it.stores.length ? `<span class="pend">${t("Laden?")}</span>` : ""}
        <div class="ok"><i style="color:var(--se-t3)">${I_CHECK}</i></div></div>`;
    }
    h += `</div>`;
    if (sel && this._costOn()) h += `<div class="finish-space"></div><div class="finish"><button class="b yes" data-act="finish">${I_CHECK}${t("Einkauf beenden")}</button></div>`;
    if (!sel) h += `<button class="fab fab-add" data-act="add" title="${t("Artikel hinzuf\u00fcgen")}" aria-label="${t("Artikel hinzuf\u00fcgen")}">${I_PLUS}</button>`;
    this._main.innerHTML = h;
    this._loadThumbs();
    const bar = this._main.querySelector(".stores"); if (bar) bar.scrollLeft = scroll;
  }

  _setStore(id) {
    this._storeId = id;
    if (id) sessionStorage.setItem(SS_STORE, id); else sessionStorage.removeItem(SS_STORE);
    this._render();
    window.scrollTo({ top: 0 });
  }

  // ------------------------------------------------------------- Gesten
  _down(e) {
    if (e.button && e.button !== 0) {
      if (e.button === 2) { const t = e.target.closest("[data-tile],[data-store]"); if (t) { e.preventDefault(); this._long(t); } }
      return;
    }
    if (e.target.closest('[data-act="photo"]')) return;   // Vorschaubild: Foto ansehen statt abhaken
    const el = e.target.closest("[data-tile],[data-store]");
    if (!el || this._dlg) return;
    const g = this._gesture = { el, x: e.clientX, y: e.clientY, t0: Date.now(), dx: 0, swipe: false, long: false, dead: false, isTile: !!el.dataset.tile,
      scrolling: Date.now() - this._lastScroll < 450 };   // Finger stoppt gerade ein Scrollen -> kein Tippen
    if (g.scrolling) g.dead = true;
    if (g.isTile && !g.dead) el.classList.add("press");
    g.timer = g.dead ? null : setTimeout(() => {
      g.long = true; el.classList.remove("press");
      if (navigator.vibrate) navigator.vibrate(35);
      this._long(el);
    }, 520);
    const move = (ev) => {
      const dx = ev.clientX - g.x, dy = ev.clientY - g.y;
      if (g.long) return;
      if (!g.swipe && (Math.abs(dy) > 8 || (!g.isTile && Math.abs(dx) > 8))) { g.dead = true; this._lastScroll = Date.now(); clearTimeout(g.timer); el.classList.remove("press"); }
      if (g.isTile && !g.dead && dx < -12 && Math.abs(dx) > Math.abs(dy)) { g.swipe = true; clearTimeout(g.timer); el.classList.remove("press"); }
      if (g.swipe) { g.dx = Math.min(0, dx); el.style.transition = "none"; el.style.transform = `translateX(${g.dx}px)`; el.style.opacity = String(1 + g.dx / 220); }
    };
    const end = (ev) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end);
      clearTimeout(g.timer); el.classList.remove("press");
      const cancelled = ev.type === "pointercancel";
      if (cancelled) this._lastScroll = Date.now();
      if (g.swipe) {
        el.style.transition = "";
        if (g.dx < -80 && !cancelled) { el.style.transform = "translateX(-120%)"; el.style.opacity = "0"; setTimeout(() => this._endGesture(() => this._removeItem(el.dataset.tile)), 160); return; }
        el.style.transform = ""; el.style.opacity = "";
      } else if (!g.long && !g.dead && !cancelled && Date.now() - g.t0 < 500) {
        this._endGesture(() => this._tap(el)); return;
      }
      this._endGesture();
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  }
  _endGesture(fn) { this._gesture = null; if (fn) fn(); if (this._dirty) { this._dirty = false; this._render(); } }

  _tap(el) {
    if (el.dataset.store) { this._setStore(this._storeId === el.dataset.store ? null : el.dataset.store); return; }
    const id = el.dataset.tile;
    if (this._storeId) this._checkItem(id, el);
    else this._openQty(id);
  }
  _long(el) {
    if (el.dataset.store) this._openStore(el.dataset.store);
    else this._openItem(el.dataset.tile);
  }

  _checkItem(id, el) {
    const entry = this._s.list[id]; if (!entry) return;
    const name = this._s.items[id].name, store = this._storeId;
    this._done.add(id); if (el) el.classList.add("done");
    setTimeout(() => {
      this._done.delete(id);
      this._op("check", { item_id: id, store_id: store, ts: Date.now() / 1000 });
      this._showToast(t("\u201e{0}\u201c abgehakt", name), () => this._op("undo_check", { item_id: id, _entry: entry }));
    }, 250);
  }
  _removeItem(id) {
    const entry = this._s.list[id]; if (!entry) return;
    const name = this._s.items[id].name;
    this._op("remove_from_list", { item_id: id });
    this._showToast(t("\u201e{0}\u201c entfernt", name), () => this._op("restore_entry", { item_id: id, entry }));
  }

  _showToast(text, undo) {
    clearTimeout(this._toastTimer);
    this._toastEl.innerHTML = `<div class="toast"><span>${esc(text)}</span>${undo ? `<button data-act="undo">${t("R\u00fcckg\u00e4ngig")}</button>` : ""}</div>`;
    this._undoFn = undo;
    this._toastTimer = setTimeout(() => { this._toastEl.innerHTML = ""; this._undoFn = null; }, undo ? 5000 : 3000);
  }

  // ------------------------------------------------------- Klick-Aktionen
  _click(e) {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const a = b.dataset.act, d = this._dlg;
    switch (a) {
      case "photo": this._viewPhoto(b.dataset.photo, b.dataset.id); break;
      case "phview": if (this._dlg && this._dlg.photo) this._viewData(this._dlg.photo, ""); else if (b.dataset.photo) this._viewPhoto(b.dataset.photo, this._dlg && this._dlg.id); break;
      case "phdel": if (this._dlg) { this._dlg.photo = null; this._renderPhotoBox(); } break;
      case "pvclose": this._pvEl().innerHTML = ""; break;
      case "undo": if (this._undoFn) this._undoFn(); this._toastEl.innerHTML = ""; this._undoFn = null; break;
      case "overview": this._setStore(null); break;
      case "add": this._openAdd(); break;
      case "newstore": this._openDlg({ type: "newstore" }); break;
      case "resort": this._op("resolve_resort", { item_id: b.dataset.id, store_id: this._storeId, accept: b.dataset.v === "1" }, { optimistic: false }); break;
      case "close": this._closeDlg(); break;
      case "pick": this._pickResult(b.dataset.id); break;
      case "pnew": this._pickResult("new"); break;
      case "chip": b.classList.toggle("on"); break;
      case "qminus": case "qplus": this._stepQty(b.closest(".qty"), a === "qplus" ? 1 : -1); break;
      case "ico": this._pickIcon(b); break;
      case "iconsearch": this._runIconSearch(this._dlgEl.querySelector("#isq").value); break;
      case "addknown": this._addKnown(); break;
      case "addback": this._dlg.sel = null; this._renderAddResults(); this._renderAddPanel(); { const q = this._dlgEl.querySelector("#q"); if (q) q.focus(); } break;
      case "addnew": this._addNew(); break;
      case "saveitem": this._saveItem(); break;
      case "listremove": this._closeDlg(); this._removeItem(d.id); break;
      case "merge": this._openMerge(d.id); break;
      case "mergeto": this._askConfirm(t("\u201e{0}\u201c mit \u201e{1}\u201c zusammenf\u00fchren? L\u00e4den, Reihenfolge und Mengen werden \u00fcbernommen.", this._s.items[d.id].name, this._s.items[b.dataset.id].name),
          async () => { await this._op("merge_items", { source_id: d.id, target_id: b.dataset.id }, { needOnline: true }); this._closeDlg(); }); break;
      case "delitem": this._askConfirm(t("\u201e{0}\u201c endg\u00fcltig l\u00f6schen? L\u00e4den, Symbol und gelernte Position gehen verloren.", this._s.items[d.id].name),
          async () => { await this._op("delete_item", { item_id: d.id }, { needOnline: true }); this._closeDlg(); }); break;
      case "saveqty": this._saveQty(); break;
      case "savestore": this._saveStore(); break;
      case "storefirst": case "storeup": case "storedown": this._moveStore(d.id, a); break;
      case "delstore": this._askConfirm(t("Laden \u201e{0}\u201c l\u00f6schen? Artikel, die nur dort erh\u00e4ltlich waren, fragen danach wieder nach einem Laden.", this._s.stores.find((s) => s.id === d.id).name),
          async () => { await this._op("delete_store", { store_id: d.id }, { needOnline: true }); if (this._storeId === d.id) this._setStore(null); this._closeDlg(); }); break;
      case "createstore": this._createStore(); break;
      case "review": this._openReview(this._dlg.id, true); break;
      case "rv": this._rvSet(b.dataset.id, b.dataset.v === "1"); break;
      case "rvtab": this._dlg.tab = b.dataset.t; this._rvRender(); break;
      case "rvrestno": for (const id of this._rvItems()) if (!(id in this._dlg.dec)) this._dlg.dec[id] = false; this._dlg.changed = true; this._rvRender(); break;
      case "rvlater": this._rvSave(false); break;
      case "rvdone": this._rvSave(true); break;
      case "settings": this._openSettings(); break;
      case "bgpick": this._dlg.bg = b.dataset.k; this._dlgEl.querySelectorAll(".sw .c").forEach((x) => x.classList.toggle("on", x === b)); this._previewBg(); break;
      case "savesettings": this._saveSettings(); break;
      case "langpick": this._radio(b, "lang"); break;
      case "costpick": this._radio(b, "cost"); break;
      case "fpay": this._radio(b, "pay"); break;
      case "finish": this._openFinish(); break;
      case "finishnone": this._finish(false); break;
      case "finishsave": this._finish(true); break;
      case "themepick": this._dlg.theme = b.dataset.k; this._dlgEl.querySelectorAll(".th").forEach((x) => x.classList.toggle("on", x === b)); this._previewBg(); break;
      case "mediapick": this._radio(b, "media"); break;
      case "closesettings": this._closeDlg(); break;
      case "savepending": this._savePending(); break;
      case "pnext": this._pendNext(); break;
      case "pskip": this._pendSkip(); break;
      case "pmerge": this._pendMerge(b.dataset.id); break;
      case "later": for (const id of d.ids) this._dismissed.add(id); this._closeDlg(); break;
      case "cyes": { const f = this._confirm && this._confirm.yes; this._confirm = null; this._cfmEl.innerHTML = ""; if (f) f(); break; }
      case "cno": this._confirm = null; this._cfmEl.innerHTML = ""; break;
    }
  }
  _input(e) {
    if (e.target.id === "phfile" && e.type === "change") { this._pickPhoto(e.target); return; }
    if (e.target.id === "rvq" && e.type === "input") { this._dlg.q = e.target.value; this._rvRender(); return; }
    if (this._dlg && this._dlg.type === "settings" && (e.target.id === "bgimg" || e.target.id === "bgdim")) this._previewBg();
    if (e.target.id === "q" && e.type === "input") { this._dlg.q = e.target.value; this._dlg.sel = null; this._renderAddResults(); this._renderAddPanel(); }
    if (e.target.matches(".qty select") && e.type === "change") {
      const q = e.target.closest(".qty"), inp = q.querySelector("input");
      if (parseNum(inp.value) <= 0) inp.value = "1";
      this._relabelUnits(q);
    }
    if (e.target.matches(".qty input")) this._relabelUnits(e.target.closest(".qty"));
  }

  // ------------------------------------------------------------- Dialoge
  _openDlg(d, html) {
    this._dlg = d;
    if (html === undefined) html = this._dlgHtml(d);
    this._dlgEl.innerHTML = `<div class="ov"><div class="dlg"><div class="handle"></div>${html}</div></div>`;
    const ov = this._dlgEl.firstElementChild;
    ov.addEventListener("click", (ev) => {
      if (ev.target !== ov) return;
      if (this._dlg && this._dlg.type === "pending") for (const id of this._dlg.ids) this._dismissed.add(id);
      this._closeDlg();
    });
    const f = this._dlgEl.querySelector("[autofocus]"); if (f) setTimeout(() => f.focus(), 50);
  }
  _closeDlg() {
    const d = this._dlg, wasSet = d && d.type === "settings";
    if (d && d.type === "finish") (this._finishLater || (this._finishLater = new Set())).add(d.sid);   // bis zum n\u00e4chsten \u00d6ffnen
    this._dlg = null; this._dlgEl.innerHTML = "";
    if (wasSet && this._s) this._applyBg(this._eff());
    this._maybePending();
  }
  _askConfirm(text, yes) {
    this._confirm = { yes };
    this._cfmEl.innerHTML = `<div class="ov" style="z-index:40;align-items:center"><div class="dlg" style="border-radius:20px;max-width:440px"><p style="font-size:17px">${esc(text)}</p>
      <div class="actions"><button class="b" data-act="cno">${t("Abbrechen")}</button><button class="b danger" data-act="cyes">${t("Ja")}</button></div></div></div>`;
  }
  _dlgHtml(d) {
    const s = this._s;
    if (d.type === "newstore") return `<h3>${t("Neuer Laden")}<button class="x" data-act="close" aria-label="${t("Schlie\u00dfen")}">${I_X}</button></h3>
      <input class="t" id="sname" placeholder="${t("z. B. Rewe")}" autofocus><div class="actions"><button class="b yes" data-act="createstore">${t("Anlegen")}</button></div>`;
    if (d.type === "store") { const st = s.stores.find((x) => x.id === d.id); return `<h3>${t("Laden bearbeiten")}<button class="x" data-act="close" aria-label="${t("Schlie\u00dfen")}">${I_X}</button></h3>
      <input class="t" id="sname" value="${esc(st.name)}">
      <h4>${t("Position in der Leiste")}</h4>
      <div class="actions" style="margin-top:0"><button class="b" data-act="storefirst">${t("Ganz nach vorne")}</button><button class="b" data-act="storeup">${t("\u2190 Weiter vorne")}</button><button class="b" data-act="storedown">${t("Weiter hinten \u2192")}</button></div>
      <div class="hint">${t("Die L\u00e4den sortieren sich nach deinen Eink\u00e4ufen der letzten 3 Monate (hier: {0}). Bei gleich vielen Eink\u00e4ufen gilt die Reihenfolge, die du hier festlegst.", st.visits90 || 0)}</div>
      <div class="actions"><button class="b blue" data-act="review">${t("Artikel zuordnen \u2026")}</button></div>
      <div class="actions"><button class="b danger" data-act="delstore">${t("Laden l\u00f6schen")}</button><button class="b yes" data-act="savestore">${t("Speichern")}</button></div>`; }
    return "";
  }
  _storeChips(selected, extra = "") {
    return `<div class="chips" ${extra}>${this._storesSorted().map((st) => `<span class="chip ${selected.includes(st.id) ? "on" : ""}" data-act="chip" data-sid="${st.id}">${esc(st.name)}</span>`).join("")}</div>`;
  }
  _chipsValue(root) { return [...root.querySelectorAll(".chip.on")].map((c) => c.dataset.sid); }
  _qtyHtml(qty, unit, key = "") {
    return `<div class="qty" data-key="${esc(key)}"><button data-act="qminus" aria-label="${t("weniger")}">\u2212</button>
      <input inputmode="decimal" value="${fmtNum(qty)}"><select>${(this._s.units || Object.keys(UNIT_NAMES)).map((u) => `<option value="${u}" ${u === unit ? "selected" : ""}>${unitName(u, qty)}</option>`).join("")}</select>
      <button data-act="qplus" aria-label="${t("mehr")}">+</button></div>`;
  }
  _qtyValue(q) { return { qty: parseNum(q.querySelector("input").value), unit: q.querySelector("select").value }; }
  _stepQty(q, dir) {
    const inp = q.querySelector("input"), u = q.querySelector("select").value;
    inp.value = fmtNum(stepVal(u, Math.max(0, parseNum(inp.value)), dir));
    this._relabelUnits(q);
  }
  /* Einheiten passend zur Menge: 1 Packung, 2 Packungen */
  _relabelUnits(q) {
    const v = parseNum(q.querySelector("input").value);
    for (const o of q.querySelectorAll("select option")) o.textContent = unitName(o.value, v);
  }

  // ---- Artikel hinzuf\u00fcgen
  _openAdd() {
    this._openDlg({ type: "add", q: "", sel: null, icon: null }, `<h3>${t("Artikel hinzuf\u00fcgen")}<button class="x" data-act="close" aria-label="${t("Schlie\u00dfen")}">${I_X}</button></h3>
      <input class="t" id="q" placeholder="${t("Artikel suchen oder neu eingeben")}" autocomplete="off" autofocus>
      <div class="res" id="res"></div><div id="panel"></div>`);
  }
  _renderAddResults() {
    const el = this._dlgEl.querySelector("#res"); if (!el) return;
    const d = this._dlg, s = this._s, q = d.q.trim();
    if (!q) { el.innerHTML = `<div class="hint">${t("Ein Wort reicht \u2013 z. B. \u201eTomate\u201c findet auch \u201eTomaten passiert\u201c.")}</div>`; return; }
    const hits = Object.values(s.items).map((it) => [it, matchScore(q, it.name)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 8);
    let h = hits.map(([it]) => `<div class="row ${d.sel === it.id ? "sel" : ""}" data-act="pick" data-id="${it.id}">
      <div class="mini"><div class="ic" style="${this._iconStyle(it.id)}"></div></div><div class="rn">${esc(it.name)}<div class="rs">${esc(this._storeNames(it.stores) || t("noch kein Laden"))}</div></div>
      ${s.list[it.id] ? `<span class="on">${t("auf Liste: ")}${esc(amountText(s.list[it.id]))}</span>` : ""}</div>`).join("");
    if (!hits.some(([it]) => identity(it.name) === identity(q)))
      h += `<div class="row new ${d.sel === "new" ? "sel" : ""}" data-act="pnew">\uff0b ${t("\u201e{0}\u201c neu anlegen", esc(q))}</div>`;
    el.innerHTML = h;
  }
  _pickResult(id) { this._dlg.sel = id; this._dlg.icon = null; this._dlg.photo = undefined; this._dlg.curPhoto = this._mediaPhotos() && id !== "new" && this._s.items[id] ? (this._s.items[id].photo || null) : null; this._renderAddResults(); this._renderAddPanel(); }
  _renderAddPanel() {
    const el = this._dlgEl.querySelector("#panel"); if (!el) return;
    const d = this._dlg, s = this._s;
    if (!d.sel) { el.innerHTML = ""; return; }
    const dlg = this._dlgEl.querySelector(".dlg");
    if (dlg) dlg.classList.toggle("compact", d.sel !== "new");
    if (d.sel !== "new") {
      // bekannter Artikel: nur Name, Kommentar und Menge
      const it = s.items[d.sel], cur = s.list[it.id];
      el.innerHTML = `<div class="khead"><div class="mini"><div class="ic" style="${this._iconStyle(it.id)}"></div></div>
          <div><div class="kn">${esc(it.name)}</div><div class="ks">${esc(this._storeNames(it.stores) || t("noch kein Laden"))}</div></div></div>
        <h4>${t("Menge")}</h4>${this._qtyHtml(it.last_qty || 1, it.unit)}
        ${cur ? `<div class="hint">${t("Steht schon auf der Liste ({0}) \u2013 die Menge wird erg\u00e4nzt.", esc(amountText(cur)))}</div>` : ""}
        <h4>${t("Kommentar")} <span style="font-weight:500">${t("(optional, verschwindet nach dem Abhaken)")}</span></h4>
        <input class="t" id="note" placeholder="${t("z. B. die gro\u00dfe Packung")}" value="${esc((cur && cur.note) || "")}" autocomplete="off">
        ${this._photoBlock()}
        <div class="actions"><button class="b" data-act="addback">${t("\u2190 Andere Suche")}</button><button class="b yes" data-act="addknown">${t("Hinzuf\u00fcgen")}</button></div>`;
      return;
    }
    const term = iconTerm(d.q);
    el.innerHTML = `<h4>${t("Wo gibt es \u201e{0}\u201c?", esc(d.q.trim()))}</h4>${this._storeChips(this._storeId ? [this._storeId] : [], 'id="newchips"')}
      <h4>${t("Symbol")}</h4><div style="display:flex;gap:8px;margin-bottom:8px"><input class="t" id="isq" value="${esc(term)}" style="font-size:15px;padding:8px"><button class="b" data-act="iconsearch">${t("Suchen")}</button></div>
      <div class="icons" id="icons"><div class="hint">${t("Suche \u2026")}</div></div>
      <h4>${t("Menge")}</h4>${this._qtyHtml(1, "St\u00fcck")}
      <h4>${t("Kommentar")} <span style="font-weight:500">${t("(optional, verschwindet nach dem Abhaken)")}</span></h4>
      <input class="t" id="note" placeholder="${t("z. B. Bio")}" autocomplete="off">
      ${this._photoBlock()}
      <div class="actions"><button class="b yes" data-act="addnew">${t("Anlegen & hinzuf\u00fcgen")}</button></div>`;
    this._runIconSearch(term);
  }
  async _runIconSearch(term) {
    const el = this._dlgEl.querySelector("#icons"); if (!el) return;
    el.innerHTML = `<div class="hint">${t("Suche \u2026")}</div>`;
    const res = await searchIcons(term);
    if (!this._dlgEl.querySelector("#icons")) return;
    if (res === null) { el.innerHTML = `<div class="hint">${t("Symbolsuche gerade nicht erreichbar \u2013 Symbol kann sp\u00e4ter per Gedr\u00fcckthalten gesetzt werden.")}</div>`; return; }
    const cur = this._dlg.icon;
    el.innerHTML = `<div class="ico none ${cur === "" ? "on" : ""}" data-act="ico" data-id="">${t("ohne")}</div>` +
      (res.length ? res.map((id) => `<div class="ico ${cur === id ? "on" : ""}" data-act="ico" data-id="${esc(id)}"><img loading="lazy" src="${iconImg(id)}" alt=""></div>`).join("")
        : `<div class="hint" style="grid-column:1/-1">${t("Nichts gefunden \u2013 anderen (englischen) Begriff probieren.")}</div>`);
  }
  _pickIcon(b) {
    this._dlg.icon = b.dataset.id;
    this._dlgEl.querySelectorAll(".ico").forEach((x) => x.classList.toggle("on", x === b));
  }
  _addEnter() {
    const d = this._dlg; if (!d || d.type !== "add" || !d.q.trim()) return;
    if (d.sel === "new") return this._addNew();
    if (d.sel) return this._addKnown();
    const exact = Object.values(this._s.items).find((it) => identity(it.name) === identity(d.q));
    this._pickResult(exact ? exact.id : "new");
  }
  async _addKnown() {
    const d = this._dlg, q = this._dlgEl.querySelector("#panel .qty"), v = this._qtyValue(q);
    if (v.qty <= 0) return this._showToast(t("Bitte eine Menge gr\u00f6\u00dfer 0 eingeben."));
    const name = this._s.items[d.sel].name;
    const note = (this._dlgEl.querySelector("#note") || {}).value || "";
    const photo = d.photo, iid = d.sel;
    await this._op("add_to_list", { item_id: iid, qty: v.qty, unit: v.unit, source: "manuell", note: note.trim() }, { optimistic: !photo });
    this._closeDlg();
    this._showToast(t("\u201e{0}\u201c hinzugef\u00fcgt", name));
    if (photo) this._sendPhoto(iid, photo);
  }
  async _addNew() {
    const d = this._dlg, name = d.q.trim(), v = this._qtyValue(this._dlgEl.querySelector("#panel .qty"));
    if (v.qty <= 0) return this._showToast(t("Bitte eine Menge gr\u00f6\u00dfer 0 eingeben."));
    const stores = this._chipsValue(this._dlgEl.querySelector("#newchips"));
    let svg = null;
    if (d.icon) { try { svg = await fetchSvg(d.icon); } catch (e) { this._showToast(t("Symbol konnte nicht geladen werden \u2013 Artikel wird ohne Symbol angelegt.")); } }
    const id = await this._op("create_item", { name, stores, unit: v.unit, icon_id: d.icon || null, icon_svg: svg }, { optimistic: false, needOnline: true });
    if (!id) return;
    const note = (this._dlgEl.querySelector("#note") || {}).value || "";
    const photo = d.photo;
    await this._op("add_to_list", { item_id: id, qty: v.qty, unit: v.unit, source: "manuell", note: note.trim() }, { optimistic: false });
    this._closeDlg();
    this._showToast(t("\u201e{0}\u201c angelegt und hinzugef\u00fcgt", name));
    if (photo) this._sendPhoto(id, photo);
  }
  _resetAdd(msg) {
    if (!this._dlg) return;
    this._dlg.q = ""; this._dlg.sel = null; this._dlg.icon = null;
    const q = this._dlgEl.querySelector("#q"); if (q) { q.value = ""; q.focus(); }
    this._renderAddResults(); this._renderAddPanel(); this._showToast(msg);
  }

  // ---- Menge (Tippen in der \u00dcbersicht)
  _openQty(id) {
    const it = this._s.items[id], e = this._s.list[id]; if (!e) return;
    this._openDlg({ type: "qty", id, photo: undefined, curPhoto: this._mediaPhotos() ? (it.photo || null) : (e.photo || null) }, `<h3>${esc(it.name)}<button class="x" data-act="close" aria-label="${t("Schlie\u00dfen")}">${I_X}</button></h3>
      ${e.amounts.map((a, i) => this._qtyHtml(a.qty, a.unit, a.source) + (a.source !== "manuell" || e.amounts.length > 1 ? `<div class="qsrc">${t("f\u00fcr: ")}${esc(a.source)}</div>` : "")).join("")}
      <h4>${t("Kommentar")} <span style="font-weight:500">${t("(verschwindet nach dem Abhaken)")}</span></h4>
      <input class="t" id="qnote" placeholder="${t("z. B. die gro\u00dfe Packung")}" value="${esc(e.note || "")}" autocomplete="off">
      ${this._photoBlock()}
      <div class="hint">${t("Gedr\u00fcckt halten \u00f6ffnet die Artikelverwaltung (L\u00e4den, Symbol, Name).")}</div>
      <div class="actions"><button class="b" data-act="listremove">${t("Von Liste entfernen")}</button><button class="b yes" data-act="saveqty">${t("Speichern")}</button></div>`);
  }
  _amountsFromDlg() {
    return [...this._dlgEl.querySelectorAll(".qty")].map((q) => ({ ...this._qtyValue(q), source: q.dataset.key || "manuell" })).filter((a) => a.qty > 0);
  }
  _saveQty() {
    const id = this._dlg.id, amounts = this._amountsFromDlg();
    if (!amounts.length) return this._showToast(t("Bitte eine Menge gr\u00f6\u00dfer 0 eingeben \u2013 oder \u201eVon Liste entfernen\u201c."));
    const note = ((this._dlgEl.querySelector("#qnote") || {}).value || "").trim();
    const photo = this._dlg.photo;
    this._op("set_amounts", { item_id: id, amounts, note });
    this._closeDlg();
    if (photo !== undefined) this._sendPhoto(id, photo);
  }

  // ---- Fotos
  _photoBlock(existing) {
    const head = this._mediaPhotos()
      ? `${t("Bild des Artikels")} <span style="font-weight:500">${t("(bleibt dauerhaft)")}</span>`
      : `${t("Foto")} <span style="font-weight:500">${t("(optional, verschwindet nach dem Abhaken)")}</span>`;
    return `<h4>${head}</h4><div class="phbox" id="phbox">${this._photoBoxHtml(existing)}</div>`;
  }
  _photoBoxHtml(existing) {
    const d = this._dlg || {};
    const data = d.photo !== undefined ? d.photo : null;
    const showExisting = d.photo === undefined && (existing || d.curPhoto);
    const pid = existing || d.curPhoto;
    if (data || showExisting) {
      const src = data || (this._photos && this._photos.get(pid)) || "";
      if (!src && pid) this._fetchPhoto(pid).then(() => this._renderPhotoBox());
      return `<div class="phprev"><img src="${src}" alt="Foto" data-act="phview" ${pid && !data ? `data-photo="${esc(pid)}"` : ""}><button data-act="phdel" aria-label="${t("Foto entfernen")}">${I_X}</button></div>
        <label class="b phbtn">${I_CAM}${t("Anderes Foto")}<input type="file" accept="image/*" id="phfile" hidden></label>`;
    }
    return `<label class="b phbtn">${I_CAM}${t("Foto aufnehmen oder ausw\u00e4hlen")}<input type="file" accept="image/*" id="phfile" hidden></label>`;
  }
  _renderPhotoBox() {
    const box = this._dlgEl.querySelector("#phbox"); if (box) box.innerHTML = this._photoBoxHtml();
  }
  async _pickPhoto(input) {
    const f = input.files && input.files[0];
    if (!f || !this._dlg) return;
    const box = this._dlgEl.querySelector("#phbox"); if (box) box.innerHTML = `<div class="hint">${t("Foto wird vorbereitet \u2026")}</div>`;
    try { this._dlg.photo = await shrinkImage(f); }
    catch (e) { this._showToast(t("Foto konnte nicht gelesen werden.")); }
    this._renderPhotoBox();
  }
  async _sendPhoto(itemId, data) {
    if (!this._online()) { this._showToast(t("F\u00fcr Fotos wird eine Verbindung ben\u00f6tigt \u2013 Artikel wurde ohne Foto gespeichert.")); return; }
    try {
      const target = this._mediaPhotos() ? "item" : "entry";
      const r = await this._hass.callWS({ type: "smart_einkauf/photo_set", item_id: itemId, data: data || null, target });
      if (r && r.photo && data) { this._photos = this._photos || new Map(); this._photos.set(r.photo, data); }
    } catch (e) { this._showToast(t("Foto konnte nicht gespeichert werden: ") + ((e && e.message) || e)); }
  }
  async _fetchPhoto(pid) {
    this._photos = this._photos || new Map();
    this._photoReq = this._photoReq || new Map();
    if (this._photos.has(pid)) return this._photos.get(pid);
    if (!this._photoReq.has(pid)) {
      this._photoReq.set(pid, this._hass.callWS({ type: "smart_einkauf/photo_get", photo_id: pid })
        .then((r) => { this._photos.set(pid, r.data); return r.data; })
        .catch(() => null).finally(() => this._photoReq.delete(pid)));
    }
    return this._photoReq.get(pid);
  }
  _loadThumbs() {
    if (!this._hass) return;
    for (const el of this._main.querySelectorAll(".ph.load")) {
      const pid = el.dataset.photo;
      this._fetchPhoto(pid).then((src) => {
        if (!src) return;
        for (const t of this._main.querySelectorAll(`.ph[data-photo="${pid}"]`)) { t.classList.remove("load"); t.insertAdjacentHTML("afterbegin", `<img src="${src}" alt="">`); }
      });
    }
  }
  _pvEl() { return this.shadowRoot.getElementById("pv"); }
  async _viewPhoto(pid, itemId) {
    const src = await this._fetchPhoto(pid);
    if (!src) { this._showToast(t("Foto ist nicht mehr vorhanden.")); return; }
    const it = itemId && this._s.items[itemId], e = itemId && this._s.list[itemId];
    this._viewData(src, it ? `${esc(it.name)}${e && e.note ? `<small>${esc(e.note)}</small>` : ""}` : "");
  }
  _viewData(src, capHtml) {
    clearTimeout(this._toastTimer); this._toastEl.innerHTML = "";
    this._pvEl().innerHTML = `<div class="pv" data-act="pvclose"><button class="x" data-act="pvclose" aria-label="${t("Schlie\u00dfen")}">${I_X}</button>
      <img src="${src}" alt="">${capHtml ? `<div class="cap">${capHtml}</div>` : ""}</div>`;
  }

  // ---- Artikelverwaltung (Gedr\u00fcckthalten)
  _openItem(id) {
    const it = this._s.items[id], e = this._s.list[id];
    this._openDlg({ type: "item", id, icon: undefined, photo: undefined, curPhoto: it.photo || null }, `<h3>${t("Artikel verwalten")}<button class="x" data-act="close" aria-label="${t("Schlie\u00dfen")}">${I_X}</button></h3>
      <input class="t" id="iname" value="${esc(it.name)}">
      <h4>${t("Erh\u00e4ltlich bei")}</h4>${this._storeChips(it.stores, 'id="itemchips"')}
      ${e ? `<h4>${t("Menge")}</h4>${e.amounts.map((a) => this._qtyHtml(a.qty, a.unit, a.source) + (a.source !== "manuell" || e.amounts.length > 1 ? `<div class="qsrc">${t("f\u00fcr: ")}${esc(a.source)}</div>` : "")).join("")}` : ""}
      ${this._mediaPhotos() ? this._photoBlock() : ""}
      <h4>${t("Symbol")}</h4><div style="display:flex;gap:8px;margin-bottom:8px"><input class="t" id="isq" value="${esc(iconTerm(it.name))}" style="font-size:15px;padding:8px"><button class="b" data-act="iconsearch">${t("Suchen")}</button></div>
      <div class="icons" id="icons"><div class="hint">${t("Tippe auf \u201eSuchen\u201c, um das Symbol zu \u00e4ndern.")}</div></div>
      <div class="actions"><button class="b yes" data-act="saveitem">${t("Speichern")}</button></div>
      <div class="actions">${e ? `<button class="b" data-act="listremove">${t("Von Liste entfernen")}</button>` : ""}<button class="b" data-act="merge">${t("Zusammenf\u00fchren \u2026")}</button><button class="b danger" data-act="delitem">${t("Endg\u00fcltig l\u00f6schen")}</button></div>`);
  }
  async _saveItem() {
    const d = this._dlg, it = this._s.items[d.id];
    const name = this._dlgEl.querySelector("#iname").value.trim() || it.name;
    const stores = this._chipsValue(this._dlgEl.querySelector("#itemchips"));
    const r = await this._op("update_item", { item_id: d.id, name, stores }, { optimistic: false, needOnline: true });
    if (r === undefined) return;
    if (d.icon !== undefined && d.icon !== null) {
      let svg = null;
      if (d.icon) { try { svg = await fetchSvg(d.icon); } catch (e) { this._showToast(t("Symbol konnte nicht geladen werden.")); } }
      if (svg || d.icon === "") await this._op("set_icon", { item_id: d.id, icon_id: d.icon || null, svg }, { optimistic: false });
    }
    if (this._s.list[d.id]) {
      const amounts = this._amountsFromDlg();
      if (amounts.length) this._op("set_amounts", { item_id: d.id, amounts });
    }
    const photo = d.photo;
    this._closeDlg();
    if (photo !== undefined) this._sendPhoto(d.id, photo);
  }
  _openMerge(id) {
    const it = this._s.items[id];
    this._openDlg({ type: "merge", id }, `<h3>${t("Zusammenf\u00fchren")}<button class="x" data-act="close" aria-label="${t("Schlie\u00dfen")}">${I_X}</button></h3>
      <div class="hint">${t("\u201e{0}\u201c wird in den gew\u00e4hlten Artikel \u00fcbernommen und danach gel\u00f6scht.", esc(it.name))}</div>
      <input class="t" id="mq" placeholder="${t("Ziel-Artikel suchen")}" autofocus style="margin-top:10px"><div class="res" id="mres"></div>`);
    const inp = this._dlgEl.querySelector("#mq"), out = this._dlgEl.querySelector("#mres");
    const upd = () => {
      const q = inp.value.trim() || it.name.split(" ")[0];
      out.innerHTML = Object.values(this._s.items).filter((x) => x.id !== id).map((x) => [x, matchScore(q, x.name)]).filter((x) => x[1] > 0)
        .sort((a, b) => b[1] - a[1]).slice(0, 10).map(([x]) => `<div class="row" data-act="mergeto" data-id="${x.id}"><div class="mini"><div class="ic" style="${this._iconStyle(x.id)}"></div></div><div class="rn">${esc(x.name)}</div></div>`).join("")
        || `<div class="hint">${t("Keine Treffer.")}</div>`;
    };
    inp.addEventListener("input", upd); upd();
  }

  // ---- L\u00e4den
  _openStore(id) { this._openDlg({ type: "store", id }); }
  /* Laden in der sichtbaren Reihenfolge verschieben; Besuche bleiben vorrangig */
  async _moveStore(id, how) {
    const ids = this._storesSorted().map((s) => s.id);
    const i = ids.indexOf(id); if (i < 0) return;
    ids.splice(i, 1);
    const j = how === "storefirst" ? 0 : how === "storeup" ? Math.max(0, i - 1) : Math.min(ids.length, i + 1);
    ids.splice(j, 0, id);
    // eigene Reihenfolge so setzen, dass sie der gew\u00fcnschten Anzeige entspricht
    const r = await this._op("set_store_order", { store_ids: ids }, { optimistic: false, needOnline: true });
    if (r === undefined) return;
    const st = this._s.stores.find((x) => x.id === id), shown = this._storesSorted().map((s) => s.id).indexOf(id);
    if (shown !== j) this._showToast(t("\u201e{0}\u201c hat weniger Eink\u00e4ufe als die L\u00e4den davor \u2013 die H\u00e4ufigkeit geht vor.", st.name));
    else this._showToast(t("\u201e{0}\u201c ist jetzt an Position {1}.", st.name, j + 1));
  }
  async _saveStore() {
    const name = this._dlgEl.querySelector("#sname").value.trim(); if (!name) return;
    if (await this._op("rename_store", { store_id: this._dlg.id, name }, { optimistic: false, needOnline: true }) !== undefined) this._closeDlg();
  }
  async _createStore() {
    const name = this._dlgEl.querySelector("#sname").value.trim(); if (!name) return;
    const id = await this._op("add_store", { name }, { optimistic: false, needOnline: true });
    if (id === undefined) return;
    this._closeDlg();
    if (id && Object.keys(this._s.items).length) { this._pendingReview = id; setTimeout(() => this._openReviewWhenReady(), 80); }
  }

  // ---- Hintergrund
  _applyTheme(key) {
    const th = THEMES[key] || THEMES.klassisch;
    const targets = [this];
    const host = this.getRootNode && this.getRootNode().host;
    if (host && host.localName === "smart-einkauf-panel") targets.push(host);
    for (const el of targets) for (const v of THEME_VARS) {
      if (th[2][v] !== undefined) el.style.setProperty(v, th[2][v]); else el.style.removeProperty(v);
    }
  }
  _applyBg(st) {
    if (!this._bgEl) return;
    st = st || {};
    this._applyTheme(st.theme);
    const key = BACKGROUNDS[st.background] ? st.background : "verlauf";
    const img = (st.image || "").trim();
    this._bgEl.style.background = img ? `center / cover no-repeat url("${img.replace(/"/g, "%22")}")` : BACKGROUNDS[key][1];
    this._bgEl.firstElementChild.style.opacity = img ? String((st.dim ?? 40) / 100) : "0";
  }
  _previewBg() {
    this._applyBg({ theme: this._dlg.theme, background: this._dlg.bg, image: this._dlgEl.querySelector("#bgimg").value, dim: parseInt(this._dlgEl.querySelector("#bgdim").value, 10) });
    const v = this._dlgEl.querySelector("#dimv"); if (v) v.textContent = this._dlgEl.querySelector("#bgdim").value;
  }
  _openSettings() {
    const st = this._eff();
    const lang = st.lang || (this._uid() ? "auto" : lsGet(LS_LANG, "auto")), media = st.media === "photos" ? "photos" : "icons";
    const radio = (act, cur, opts) => `<div class="chips radio">${opts.map(([k, n]) => `<span class="chip ${k === cur ? "on" : ""}" data-act="${act}" data-k="${k}">${n}</span>`).join("")}</div>`;
    const theme = THEMES[st.theme] ? st.theme : "klassisch";
    const thCard = (k, [n, sub, v]) => {
      const g = (a, b, c) => `linear-gradient(165deg,${v[a] || ""} 0%,${v[b] || ""} 100%)`;
      const tile = v["--se-t1"] ? g("--se-t1", "--se-t3") : "linear-gradient(165deg,#6be684,#2fb24c)";
      const store = v["--se-s1"] ? `${v["--se-sg"] || ""}${v["--se-sg"] ? "," : ""}linear-gradient(180deg,${v["--se-s1"]},${v["--se-s2"]})` : "linear-gradient(180deg,#c4e9f9,#8fd0ee)";
      const edge = v["--se-edge"] ? `box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 0 0 1px ${v["--se-edge"]}` : "box-shadow:inset 0 1px 0 rgba(255,255,255,.5)";
      const bg = v["--se-bg"] || "linear-gradient(170deg,#f1f7fb,#f4f8f2)";
      return `<div class="th ${k === theme ? "on" : ""}" data-act="themepick" data-k="${k}"><div class="pv2" style="background:${bg}"><i style="background:${tile};${edge}"></i><i style="background:${store};${edge}"></i></div>
        <div class="tn">${t(n)}<small>${t(sub)}</small></div></div>`;
    };
    this._openDlg({ type: "settings", bg: st.background || "verlauf", lang, media, theme, cost: this._finishOn() ? "on" : "off" }, `<h3>${t("Einstellungen")}<button class="x" data-act="closesettings" aria-label="${t("Schlie\u00dfen")}">${I_X}</button></h3>
      ${this._uid() ? `<div class="hint" style="margin:-2px 0 6px">${t("Einstellungen f\u00fcr <b>{0}</b> \u2013 gelten auf allen Ger\u00e4ten, auf denen du angemeldet bist.", esc(this._uname()))}</div>` : ""}
      <h4>${t("Design")}</h4><div class="themes">${Object.entries(THEMES).map(([k, x]) => thCard(k, x)).join("")}</div>
      <h4>${t("Sprache")}</h4>
      ${radio("langpick", lang, [["auto", t("Automatisch")], ["de", "Deutsch"], ["en", "English"]])}
      <div class="hint">${t("Automatisch = Sprache deines Home-Assistant-Benutzers.")}</div>
      <h4>${t("Darstellung der Artikel")}</h4>
      ${radio("mediapick", media, [["icons", t("Symbole")], ["photos", t("Bilder")]])}
      <div class="hint" id="mediahint">${this._mediaHint(media)}</div>
      <h4>${t("Hintergrundfarbe")}</h4><div class="sw">${Object.entries(BACKGROUNDS).map(([k, [n, css]]) =>
        `<div class="c ${k === (st.background || "verlauf") ? "on" : ""}" data-act="bgpick" data-k="${k}" style="background:${css}">${t(n)}</div>`).join("")}</div>
      <h4>${t("Hintergrundbild (optional)")}</h4>
      <input class="t" id="bgimg" placeholder="/local/einkauf/hintergrund.jpg" value="${esc(st.image || "")}" style="font-size:15px">
      <div class="hint">${t("Bild per Samba nach <b>config/www/einkauf/</b> kopieren und hier <b>/local/einkauf/dateiname.jpg</b> eintragen. Leer lassen = Farbe.")}</div>
      <h4>${t("Bild abschw\u00e4chen:")} <span id="dimv">${st.dim ?? 40}</span> %</h4>
      <input type="range" id="bgdim" min="0" max="90" step="5" value="${st.dim ?? 40}">
      ${this._s.kosten ? `<h4>${t("Kosten")}</h4>${radio("costpick", this._finishOn() ? "on" : "off", [["off", t("Aus")], ["on", t("\u201eEinkauf fertig\u201c mit Betrag")]])}
      <div class="hint">${t("Zeigt im Laden den Knopf \u201eEinkauf fertig\u201c. Betrag und wer bezahlt hat, gehen an die Kosten-App. Gilt f\u00fcr alle Benutzer.")}</div>` : ""}
      ${this._uid() ? `<label class="forall"><input type="checkbox" id="forall"> ${t("Als Grundeinstellung f\u00fcr alle Benutzer \u00fcbernehmen (Sprache bleibt pers\u00f6nlich)")}</label>` : ""}
      <div class="actions"><button class="b" data-act="closesettings">${t("Abbrechen")}</button><button class="b yes" data-act="savesettings">${t("Speichern")}</button></div>`);
  }
  _mediaHint(m) {
    return m === "photos"
      ? t("Jeder Artikel kann ein eigenes Foto bekommen. Es erscheint im Kreis der Kachel statt des Symbols und bleibt dauerhaft.")
      : t("Wie bisher: Ein Foto ist ein Hinweis f\u00fcr den Einkauf und wird nach dem Abhaken gel\u00f6scht. Dauerhafte Bilder bleiben gespeichert und erscheinen wieder, wenn du zur\u00fcck auf \u201eBilder\u201c stellst.");
  }
  _radio(b, key) {
    this._dlg[key] = b.dataset.k;
    b.parentElement.querySelectorAll(".chip").forEach((x) => x.classList.toggle("on", x === b));
    if (key === "media") { const h = this._dlgEl.querySelector("#mediahint"); if (h) h.textContent = this._mediaHint(b.dataset.k); }
  }
  async _saveSettings() {
    const d = this._dlg;
    if (this._s.kosten && (d.cost === "on") !== this._finishOn()) {
      this._op("set_cost_transfer", { enabled: d.cost === "on" });
      this._s.settings = Object.assign({}, this._s.settings, { finish_button: d.cost === "on" });
    }
    lsSet(LS_LANG, d.lang);
    const forAll = !!(this._dlgEl.querySelector("#forall") || {}).checked;
    const data = { theme: d.theme, background: d.bg, image: this._dlgEl.querySelector("#bgimg").value.trim(), dim: parseInt(this._dlgEl.querySelector("#bgdim").value, 10), media: d.media, lang: d.lang, for_all: forAll };
    const cur = this._eff();
    const same = !forAll && ["theme", "background", "image", "dim"].every((k) => (cur[k] ?? DEF_SET[k]) === data[k]) && (cur.media || "icons") === data.media && (cur.lang || "auto") === data.lang;
    const ok = same || await this._op("set_settings", data, { optimistic: false, needOnline: true }) !== undefined;
    if (ok && !same) {   // sofort lokal \u00fcbernehmen, der Server schickt den Stand gleich hinterher
      const g = this._s.settings = Object.assign({}, this._s.settings || {});
      const users = g.users = Object.assign({}, g.users || {}), uid = this._uid();
      const { lang, for_all, ...look } = data;
      if (!uid || forAll) { Object.assign(g, look); if (uid) users[uid] = { lang }; }
      else users[uid] = Object.assign({}, users[uid] || {}, look, { lang });
    }
    this._applyLang();
    this._closeDlg(); this._render();
  }
  _finishOn() { return !(this._s && this._s.settings && this._s.settings.finish_button === false); }
  _costOn() { return !!(this._s && this._s.kosten && this._finishOn()); }
  _openFinish(sid, auto) {
    const k = this._s.kosten, st = this._s.stores.find((x) => x.id === (sid || this._storeId));
    if (!k || !st) return;
    const [A, B] = k.people, me = (k.people.find((p) => p.user && p.user === this._uid()) || A).id;
    const radio = (act, cur, opts) => `<div class="chips radio">${opts.map(([key, n]) => `<span class="chip ${key === cur ? "on" : ""}" data-act="${act}" data-k="${key}">${esc(n)}</span>`).join("")}</div>`;
    this._openDlg({ type: "finish", sid: st.id, pay: me, auto: !!auto }, `<h3>${t("Einkauf bei {0} beenden", esc(st.name))}<button class="x" data-act="close" aria-label="${t("Schlie\u00dfen")}">${I_X}</button></h3>
      ${auto ? `<div class="hint" style="margin-top:0">${t("Du hast bei {0} eingekauft, den Einkauf aber noch nicht beendet. Mit \u2715 fragt die App beim n\u00e4chsten \u00d6ffnen wieder.", esc(st.name))}</div>` : ""}
      <h4>${t("Bezahlt von")}</h4>${radio("fpay", me, [[A.id, A.name], [B.id, B.name]])}
      <h4>${t("Bezahlter Betrag")}</h4>
      <div class="famt"><input class="t" id="famt" inputmode="decimal" placeholder="0,00" autocomplete="off" autofocus><span>\u20ac</span></div>
      <h4>${t("Davon nur f\u00fcr {0} (optional)", esc(A.name))}</h4>
      <div class="famt small"><input class="t" id="fpriv-${A.id}" inputmode="decimal" placeholder="0,00" autocomplete="off"><span>\u20ac</span></div>
      <h4>${t("Davon nur f\u00fcr {0} (optional)", esc(B.name))}</h4>
      <div class="famt small"><input class="t" id="fpriv-${B.id}" inputmode="decimal" placeholder="0,00" autocomplete="off"><span>\u20ac</span></div>
      <div class="hint">${t("\u201eFertig & teilen\u201c: Der Rest wird halbiert, und was nur f\u00fcr die andere Person war, zahlt sie ganz. \u201eNicht verrechnen\u201c schlie\u00dft den Einkauf nur ab.")}</div>
      <div class="actions"><button class="b" data-act="finishnone">${t("Nicht verrechnen")}</button><button class="b yes" data-act="finishsave">${t("Fertig & teilen")}</button></div>`);
  }
  /* Offener Einkauf (abgehakt, aber nicht beendet): beim n\u00e4chsten \u00d6ffnen nachfragen \u2013
   * fr\u00fchestens 15 Minuten nach dem letzten Abhaken, damit es nicht im Laden aufpoppt. */
  _maybeAskFinish() {
    if (!this._s || !this._costOn() || this._dlg) return;
    const now = Date.now() / 1000, later = this._finishLater || (this._finishLater = new Set());
    const open = this._s.stores.filter((st) => st.finish_pending && now - st.finish_pending >= 900 && !later.has(st.id))
      .sort((a, b) => b.finish_pending - a.finish_pending);
    if (open.length) this._openFinish(open[0].id, true);
  }
  _finish(withAmount) {
    const d = this._dlg, st = this._s.stores.find((x) => x.id === d.sid);
    const data = { store_id: d.sid };
    if (withAmount) {
      const num = (sel) => parseFloat(String(this._dlgEl.querySelector(sel).value).replace(/\s|\u20ac/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0;
      const other = d.pay === "a" ? "b" : "a";
      const total = num("#famt"), privMe = num(`#fpriv-${d.pay}`), privOther = num(`#fpriv-${other}`);
      if (!(total > 0)) { this._showToast(t("Bitte den bezahlten Betrag eingeben \u2013 oder \u201eNicht verrechnen\u201c.")); return; }
      if (privMe < 0 || privOther < 0 || privMe + privOther > total + 0.001) { this._showToast(t("Die privaten Anteile k\u00f6nnen zusammen nicht gr\u00f6\u00dfer als der Betrag sein.")); return; }
      const amt = Math.round((total - privMe - privOther) * 100) / 100;
      if (!(amt > 0) && !(privOther > 0)) { this._finish(false); return; }   // alles nur f\u00fcr den Zahler
      if (privMe + privOther > 0) data.private = Math.round((privMe + privOther) * 100) / 100;
      if (privOther > 0) data.other_private = Math.round(privOther * 100) / 100;
      const n = new Date();
      Object.assign(data, { amount: Math.max(0, amt), payer: d.pay, split: "half",
        date: `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}` });
    }
    this._op("finish_shopping", data);
    this._closeDlg();
    this._setStore(null);
    setTimeout(() => this._maybeAskFinish(), 2500);   // ggf. weiterer Laden offen
    const eurf = (v) => v.toLocaleString(LANG === "en" ? "en-GB" : "de-DE", { style: "currency", currency: "EUR" });
    this._showToast(withAmount
      ? t("Einkauf bei {0} abgeschlossen \u2013 eingetragen: {1}", st ? st.name : "",
          [data.amount > 0 ? t("{0} geteilt", eurf(data.amount)) : "", data.other_private ? t("{0} nur f\u00fcr {1}", eurf(data.other_private), ((this._s.kosten.people.find((p) => p.id !== d.pay)) || {}).name || "") : ""].filter(Boolean).join(", "))
      : t("Einkauf bei {0} abgeschlossen \u2013 nicht verrechnet", st ? st.name : ""));
  }
  _mediaPhotos() { return !!this._s && this._eff().media === "photos"; }
  _uid() { return (this._hass && this._hass.user && this._hass.user.id) || null; }
  _uname() { return (this._hass && this._hass.user && this._hass.user.name) || ""; }
  /* g\u00fcltige Einstellungen: Grundeinstellung + pers\u00f6nliche Abweichungen des HA-Benutzers */
  _eff() {
    const g = (this._s && this._s.settings) || {}, uid = this._uid();
    const { users, ...base } = g;
    return Object.assign({}, base, (uid && users && users[uid]) || {});
  }
  _applyLang() {
    const h = this._hass;   // mit HA-Benutzer: Sprache des Benutzers, sonst die des Ger\u00e4ts
    const pref = this._uid() ? ((this._s && this._eff().lang) || "auto") : lsGet(LS_LANG, "auto");
    const auto = String((h && ((h.locale && h.locale.language) || h.language)) || navigator.language || "de");
    const l = pref === "de" || pref === "en" ? pref : (auto.toLowerCase().startsWith("de") ? "de" : "en");
    const changed = l !== LANG;
    LANG = l;
    const w = this.shadowRoot.querySelector(".wrap"); if (w) w.setAttribute("lang", l);
    if (changed) this.dispatchEvent(new CustomEvent("se-lang", { bubbles: true, composed: true }));
    return changed;
  }

  // ---- Pr\u00fcfliste: welche Artikel gibt es im neuen Laden?
  _maybeReview() {
    if (!this._s || this._dlg) return;
    let seen = []; try { seen = JSON.parse(sessionStorage.getItem("se_rv_seen") || "[]"); } catch (e) { /* */ }
    const st = this._s.stores.find((x) => x.review && x.review.open && !seen.includes(x.id));
    if (st && Object.keys(this._s.items).length) this._openReview(st.id);
  }
  _rvItems() {
    return Object.values(this._s.items).sort((a, b) => a.name.localeCompare(b.name, "de")).map((i) => i.id);
  }
  _openReview(storeId, manual = false) {
    const st = this._s.stores.find((x) => x.id === storeId); if (!st) return;
    if (manual && !(st.review && st.review.open)) this._op("review_start", { store_id: storeId }, { optimistic: false });
    const dec = {};
    for (const [id, v] of Object.entries((st.review && st.review.decided) || {})) dec[id] = v;
    for (const it of Object.values(this._s.items)) if (it.stores.includes(storeId)) dec[it.id] = true;
    this._openDlg({ type: "review", sid: storeId, dec, start: JSON.stringify(dec), changed: false, tab: "open", q: "" },
      `<h3>${t("Was gibt es bei {0}?", esc(st.name))}<button class="x" data-act="rvlater" aria-label="${t("Schlie\u00dfen")}">${I_X}</button></h3>
      <p class="lead">${t("Tippe bei jedem Artikel auf \u2713 (gibt es) oder \u2715 (gibt es nicht). Dein Stand wird gespeichert \u2013 du kannst jederzeit sp\u00e4ter weitermachen.")}</p>
      <div class="prog"><i id="rvbar"></i></div><div class="hint" id="rvcount" style="margin-top:2px"></div>
      <div class="tabs"><button data-act="rvtab" data-t="open">${t("Offen")}</button><button data-act="rvtab" data-t="all">${t("Alle")}</button></div>
      <input class="t" id="rvq" placeholder="${t("Artikel filtern")}" autocomplete="off" style="font-size:15px;padding:10px 14px;margin-bottom:10px">
      <div class="rlist" id="rlist"></div>
      <div class="sticky"><button class="link" data-act="rvrestno">${t("Alle \u00fcbrigen: gibt es nicht")}</button><div class="actions" id="rvact" style="margin-top:6px"></div></div>`);
    this._rvRender();
  }
  _rvSet(id, v) {
    const d = this._dlg;
    if (d.dec[id] === v) delete d.dec[id]; else d.dec[id] = v;
    d.changed = JSON.stringify(d.dec) !== d.start;
    const row = this._dlgEl.querySelector(`.rrow[data-id="${id}"]`);
    if (row && d.tab === "open" && id in d.dec) { row.style.transition = "opacity .2s"; row.style.opacity = "0"; setTimeout(() => this._rvRender(), 200); }
    else this._rvRender();
  }
  _rvRender() {
    const d = this._dlg; if (!d || d.type !== "review") return;
    const all = this._rvItems(), done = all.filter((id) => id in d.dec).length;
    this._dlgEl.querySelector("#rvbar").style.width = (all.length ? (100 * done / all.length) : 100) + "%";
    this._dlgEl.querySelector("#rvcount").textContent = t("{0} von {1} Artikeln gepr\u00fcft", done, all.length);
    this._dlgEl.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === d.tab));
    const q = d.q.trim();
    const ids = all.filter((id) => (d.tab === "all" || !(id in d.dec)) && (!q || matchScore(q, this._s.items[id].name) > 0));
    this._dlgEl.querySelector("#rlist").innerHTML = ids.length ? ids.map((id) => {
      const it = this._s.items[id], v = d.dec[id];
      return `<div class="rrow" data-id="${id}"><div class="mini" style="width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(165deg,#6be684,#2fb24c)"><div class="ic" style="width:20px;height:20px;background:#fff;${this._iconStyle(id)}"></div></div>
        <div class="rn">${esc(it.name)}<div class="rs" style="font-size:11.5px;color:#5b6b7b;font-weight:600">${esc(this._storeNames(it.stores.filter((x) => x !== d.sid)) || t("sonst nirgends"))}</div></div>
        <div class="seg"><button class="y ${v === true ? "on" : ""}" data-act="rv" data-id="${id}" data-v="1" aria-label="${t("gibt es")}">${I_CHECK}</button><button class="n ${v === false ? "on" : ""}" data-act="rv" data-id="${id}" data-v="0" aria-label="${t("gibt es nicht")}">${I_X}</button></div></div>`;
    }).join("") : `<div class="empty" style="padding:20px">${d.tab === "open" && !q ? t("Alle Artikel sind gepr\u00fcft") + " \u{1f389}" : t("Keine Treffer.")}</div>`;
    const allDone = done === all.length;
    this._dlgEl.querySelector("#rvact").innerHTML = allDone
      ? `<button class="b yes" data-act="rvdone">${I_CHECK.replace("<svg", '<svg style="width:18px;height:18px;vertical-align:-3px;margin-right:6px"')}${t("Alle Artikel gepr\u00fcft")}</button>`
      : `<button class="b" data-act="rvlater">${d.changed ? t("N\u00e4chstes Mal weitermachen") : t("\u00dcberspringen")}</button><button class="b yes" disabled>${t("Noch {0} offen", all.length - done)}</button>`;
  }
  async _rvSave(finish) {
    const d = this._dlg;
    try { const seen = JSON.parse(sessionStorage.getItem("se_rv_seen") || "[]"); if (!seen.includes(d.sid)) seen.push(d.sid); sessionStorage.setItem("se_rv_seen", JSON.stringify(seen)); } catch (e) { /* */ }
    if (d.changed || finish) {
      const r = await this._op("review_save", { store_id: d.sid, decisions: d.dec, finish }, { optimistic: false, needOnline: true });
      if (r === undefined) return;
    }
    this._closeDlg();
    if (finish) this._showToast(t("Super \u2013 alle Artikel sind zugeordnet."));
  }

  // ---- Unbekannte Artikel (Sprache / Import)
  _openReviewWhenReady(tries = 0) {
    const id = this._pendingReview, st = this._s && this._s.stores.find((x) => x.id === id);
    if (st) { this._pendingReview = null; if (!this._dlg) this._openReview(id); }
    else if (tries < 30) setTimeout(() => this._openReviewWhenReady(tries + 1), 100);
  }
  _pendingIds() {
    if (!this._s) return [];
    return Object.keys(this._s.list).filter((id) => { const it = this._s.items[id]; return it && (it.pending || !it.stores.length) && !this._dismissed.has(id); });
  }
  _maybePending() {
    if (!this._s || this._dlg) return;
    if (this._cfg?.pending_popup === false) return this._maybeReview();
    const ids = this._pendingIds();
    if (!ids.length) return this._maybeReview();
    this._openDlg({ type: "pending", ids, i: 0, done: 0 }, `<h3>${t("Neue Artikel")}<button class="x" data-act="later" aria-label="${t("Sp\u00e4ter")}">${I_X}</button></h3>
      <p class="lead">${t("Diese Artikel kennt die Einkaufsliste noch nicht. W\u00e4hle pro Artikel, wo es ihn gibt \u2013 dann kommt der n\u00e4chste.")}</p>
      <div class="pcount"><span id="pcnt"></span><div class="prog"><i id="pbar"></i></div></div>
      <div class="stack" id="pstack"></div>
      <div class="actions"><button class="b" data-act="pskip">${t("Sp\u00e4ter")}</button><button class="b yes" data-act="pnext">${I_CHECK.replace("<svg", '<svg style="width:18px;height:18px;vertical-align:-3px;margin-right:6px"')}${t("Speichern & weiter")}</button></div>`);
    this._pendRender();
  }
  /* aktuelle Karte \u2013 bereits erledigte (z. B. auf anderem Ger\u00e4t) \u00fcberspringen */
  _pendCur() {
    const d = this._dlg;
    while (d.i < d.ids.length) {
      const it = this._s.items[d.ids[d.i]];
      if (it && this._s.list[it.id] && (it.pending || !it.stores.length) && !this._dismissed.has(it.id)) return it;
      d.i++;
    }
    return null;
  }
  _pendCount() {
    const d = this._dlg; if (!d || d.type !== "pending") return;
    const total = d.ids.length, pos = Math.min(d.i + 1, total);
    const c = this._dlgEl.querySelector("#pcnt"), b = this._dlgEl.querySelector("#pbar");
    if (c) c.textContent = t("Artikel {0} von {1}", pos, total);
    if (b) b.style.width = (total ? (100 * d.i / total) : 100) + "%";
  }
  _similar(it) {
    return Object.values(this._s.items)
      .filter((x) => x.id !== it.id && !x.pending && x.stores.length)
      .map((x) => [x, Math.max(matchScore(x.name, it.name), matchScore(it.name, x.name))])
      .filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
  }
  _pendRender() {
    const d = this._dlg; if (!d || d.type !== "pending") return;
    const it = this._pendCur();
    if (!it) { const n = d.done; this._closeDlg(); if (n) this._showToast(n === 1 ? t("Neuer Artikel ist zugeordnet.") : t("Alle {0} neuen Artikel sind zugeordnet.", n)); return; }
    this._pendCount();
    const left = d.ids.length - d.i - 1;
    const entry = this._s.list[it.id];
    const srcs = [...new Set(entry.amounts.map((a) => a.source).filter((x) => x && x !== "manuell"))];
    const sim = this._similar(it);
    this._dlgEl.querySelector("#pstack").innerHTML = `
      ${left > 1 ? `<div class="scard ghost g2"></div>` : ""}${left > 0 ? `<div class="scard ghost g1"></div>` : ""}
      <div class="scard top" id="pcard" data-pid="${it.id}">
        <div class="phead"><div class="med"><div class="icw"><div class="ic" style="${this._iconStyle(it.id)}"></div></div></div>
          <div class="pn"><input id="pname" value="${esc(it.name)}" aria-label="${t("Name")}"><div class="ps">${esc(amountText(entry))}${srcs.length ? ` \u00b7 ${t("f\u00fcr: ")}${esc(srcs.join(", "))}` : ""}</div></div></div>
        <h4>${t("Wo gibt es das?")}</h4>${this._storeChips(this._storeId ? [this._storeId] : [], 'id="pchips"')}
        ${sim.length ? `<h4>${t("Oder ist das ein Artikel, den es schon gibt?")}</h4><div class="sim">${sim.map((x) => `<div class="row" data-act="pmerge" data-id="${x.id}">
            <div class="mini"><div class="ic" style="${this._iconStyle(x.id)}"></div></div><div class="rn">${esc(x.name)}<div class="rs">${esc(this._storeNames(x.stores))}</div></div><span class="go">${t("\u00fcbernehmen \u2192")}</span></div>`).join("")}</div>` : ""}
      </div>`;
  }
  _pendAdvance(dir = "right") {
    const d = this._dlg, card = this._dlgEl.querySelector("#pcard");
    d.i++;
    if (card) { card.classList.add("out"); if (dir === "left") card.classList.add("left"); setTimeout(() => this._pendRender(), 230); }
    else this._pendRender();
  }
  async _pendNext() {
    const d = this._dlg, it = this._pendCur(); if (!it) return;
    const stores = this._chipsValue(this._dlgEl.querySelector("#pchips"));
    if (!stores.length) { this._showToast(t("Bitte mindestens einen Laden w\u00e4hlen \u2013 oder \u201eSp\u00e4ter\u201c.")); return; }
    const name = (this._dlgEl.querySelector("#pname").value || "").trim() || it.name;
    const r = await this._op("update_item", { item_id: it.id, name, stores }, { optimistic: false, needOnline: true });
    if (r === undefined || this._dlg !== d) return;
    d.done++;
    this._pendAdvance("right");
  }
  async _pendMerge(targetId) {
    const d = this._dlg, it = this._pendCur(); if (!it) return;
    const r = await this._op("merge_items", { source_id: it.id, target_id: targetId }, { optimistic: false, needOnline: true });
    if (r === undefined || this._dlg !== d) return;
    d.done++;
    this._showToast(t("Zu \u201e{0}\u201c hinzugef\u00fcgt", this._s.items[targetId] ? this._s.items[targetId].name : ""));
    this._pendAdvance("right");
  }
  _pendSkip() {
    const it = this._pendCur(); if (!it) return;
    this._dismissed.add(it.id);
    this._pendAdvance("left");
  }
  async _savePending() { /* ersetzt durch den Stapel */ }
}

// ----------------------------------------------------- Seitenleisten-Seite
class SmartEinkaufPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;position:relative;height:100vh;height:100dvh;overflow:hidden}
      .top{box-sizing:border-box;position:absolute;top:0;left:0;right:0;height:calc(52px + env(safe-area-inset-top));padding:env(safe-area-inset-top) 12px 0;display:flex;align-items:center;gap:8px;
        background:rgba(255,255,255,.62);backdrop-filter:blur(14px) saturate(1.4);-webkit-backdrop-filter:blur(14px) saturate(1.4);color:var(--navy,#10243a);
        font:800 18px "Plus Jakarta Sans",Roboto,sans-serif;letter-spacing:-.01em;z-index:3;border-bottom:1px solid rgba(16,36,58,.08)}
      .top .logo{width:30px;height:30px;border-radius:10px;background:linear-gradient(160deg,var(--se-t1,#6be684),var(--se-t3,#2fb24c));display:flex;align-items:center;justify-content:center;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 0 0 1px var(--se-edge,transparent),0 4px 10px -4px var(--se-tsh,rgba(20,140,50,.8))}
      .top .logo svg{width:18px;height:18px;color:var(--se-tx,#fff)}
      .top button{background:none;border:none;color:inherit;font-size:26px;cursor:pointer;display:none;padding:4px 8px}
      :host([narrow]) .top button{display:block}
      .scroll{box-sizing:border-box;position:absolute;top:0;padding-top:calc(52px + env(safe-area-inset-top));left:0;right:0;bottom:0;overflow-y:auto;-webkit-overflow-scrolling:touch}
    </style><div class="top"><button title="Menu">\u2630</button><span class="logo">${SVG('<path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L20.5 8H6.2"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>', 2.4)}</span><span class="ttl">Einkauf</span></div><div class="scroll"></div>`;
    this._card = document.createElement("smart-einkauf-card");
    this._card.setConfig({});
    this._card.addEventListener("se-lang", () => { this.shadowRoot.querySelector(".ttl").textContent = t("Einkauf"); });
    this.shadowRoot.querySelector(".scroll").appendChild(this._card);
    this.shadowRoot.querySelector(".top button").addEventListener("click", () =>
      this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true })));
  }
  set hass(h) { this._card.hass = h; this.shadowRoot.querySelector(".ttl").textContent = t("Einkauf"); }
  set narrow(n) { this.toggleAttribute("narrow", !!n); }
  set panel(p) { /* keine Optionen */ }
  set route(r) { /* nicht ben\u00f6tigt */ }
}

if (!customElements.get("smart-einkauf-card")) customElements.define("smart-einkauf-card", SmartEinkaufCard);
if (!customElements.get("smart-einkauf-panel")) customElements.define("smart-einkauf-panel", SmartEinkaufPanel);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "smart-einkauf-card"))
  window.customCards.push({ type: "smart-einkauf-card", name: "Smart Einkauf", description: "Lernende Einkaufsliste mit L\u00e4den", preview: false });
console.info(`%c SMART-EINKAUF %c ${VERSION} `, "background:#47D45A;color:#fff;font-weight:700", "background:#12263A;color:#fff");
})();
