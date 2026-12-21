"""Reine Logik der Smart-Einkaufsliste (ohne Home-Assistant-Abhängigkeiten).

Enthält Läden, Artikelkatalog, aktuelle Liste, Lernlogik für die
Sortierung pro Laden sowie die wortbasierte Suche.
"""
from __future__ import annotations

import heapq
import re
import time
import uuid
from bisect import bisect_left
from typing import Any

TRIP_GAP_SECONDS = 90 * 60      # Pause, nach der ein Einkauf als beendet gilt
RESORT_THRESHOLD = 5            # so oft abweichend abgehakt -> Nachfrage
SURE_COUNT = 5                  # so oft gleich abgehakt -> Paar gilt als sicher
VISIT_WINDOW_DAYS = 90          # Läden-Reihenfolge: Besuche der letzten 3 Monate
MAX_VISITS = 200
MAX_OP_IDS = 500
DEFAULT_STORES = ["Kaufland", "Lidl", "Aldi", "Apotheke", "Bauhaus", "Netto"]
DEFAULT_SETTINGS = {"background": "verlauf", "image": "", "dim": 40, "media": "icons", "theme": "klassisch", "finish_button": True}
MEDIA_MODES = ("icons", "photos")
UNITS = ["Stück", "Packung", "Dose", "Glas", "Tube", "Flasche", "Kiste", "Sixpack", "Bund", "g", "kg", "ml", "l"]
MANUAL = "manuell"

_UMLAUTS = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})
_SUFFIXES = ("en", "er", "es", "em", "e", "n", "s")


# --------------------------------------------------------------------------
# Suche / Normalisierung
# --------------------------------------------------------------------------
def tokens(text: str) -> list[str]:
    text = (text or "").lower().translate(_UMLAUTS)
    return [t for t in re.split(r"[^a-z0-9]+", text) if t]


def stem(tok: str) -> str:
    for suf in _SUFFIXES:
        if tok.endswith(suf) and len(tok) - len(suf) >= 3:
            return tok[: -len(suf)]
    return tok


def identity(name: str) -> str:
    """Schlüssel, der Wortreihenfolge und Endungen ignoriert."""
    return " ".join(sorted(stem(t) for t in tokens(name)))


def matches(query: str, name: str) -> bool:
    stems = [stem(t) for t in tokens(query)]
    if not stems:
        return False
    full = "".join(tokens(name))
    return all(s in full for s in stems)


def _new_id() -> str:
    return uuid.uuid4().hex[:10]


def _lis_ids(seq: list[str], pos: dict[str, int]) -> set[str]:
    """Längste aufsteigende Teilfolge (nach gelernter Position)."""
    tails: list[int] = []
    tails_idx: list[int] = []
    prev = [-1] * len(seq)
    for i, item in enumerate(seq):
        p = pos[item]
        j = bisect_left(tails, p)
        if j == len(tails):
            tails.append(p)
            tails_idx.append(i)
        else:
            tails[j] = p
            tails_idx[j] = i
        prev[i] = tails_idx[j - 1] if j > 0 else -1
    result: set[str] = set()
    k = tails_idx[-1] if tails_idx else -1
    while k >= 0:
        result.add(seq[k])
        k = prev[k]
    return result


class ShoppingData:
    """Datenhaltung + alle Operationen. `data` ist JSON-serialisierbar."""

    def __init__(self, data: dict | None = None) -> None:
        if not data:
            data = {
                "version": 1,
                "stores": [self._make_store(n) for n in DEFAULT_STORES],
                "items": {},
                "icons": {},
                "icon_rev": 0,
                "list": {},
                "resort": [],
                "recent": {},
                "op_ids": [],
            }
        data.setdefault("settings", dict(DEFAULT_SETTINGS))
        for key, val in DEFAULT_SETTINGS.items():   # neue Einstellungen ergänzen, vorhandene behalten
            data["settings"].setdefault(key, val)
        self.data = data

    # ---------------------------------------------------------------- helpers
    @staticmethod
    def _make_store(name: str) -> dict:
        return {"id": _new_id(), "name": name.strip(), "order": [], "uses": 0,
                "visits": [], "trip": {"last_ts": 0, "seq": []}}

    def store(self, store_id: str) -> dict:
        for s in self.data["stores"]:
            if s["id"] == store_id:
                return s
        raise KeyError(f"Unbekannter Laden: {store_id}")

    def item(self, item_id: str) -> dict:
        try:
            return self.data["items"][item_id]
        except KeyError as err:
            raise KeyError(f"Unbekannter Artikel: {item_id}") from err

    def seen_op(self, op_id: str | None) -> bool:
        """True, wenn die Operation schon verarbeitet wurde (Offline-Wiederholung)."""
        if not op_id:
            return False
        ids = self.data["op_ids"]
        if op_id in ids:
            return True
        ids.append(op_id)
        del ids[:-MAX_OP_IDS]
        return False

    def find_by_name(self, name: str) -> str | None:
        key = identity(name)
        if not key:
            return None
        for iid, it in self.data["items"].items():
            if identity(it["name"]) == key:
                return iid
        return None

    # ------------------------------------------------------------------ stores
    def add_store(self, name: str) -> str:
        if not name.strip():
            raise ValueError("Name fehlt")
        st = self._make_store(name)
        if self.data["items"]:
            st["review"] = {"open": True, "decided": {}}
        self.data["stores"].append(st)
        return st["id"]

    # ---------------------------------------------- Prüfliste für einen Laden
    def review_start(self, store_id: str) -> None:
        st = self.store(store_id)
        decided = {iid: True for iid, it in self.data["items"].items() if store_id in it["stores"]}
        old = (st.get("review") or {}).get("decided", {})
        decided.update({k: v for k, v in old.items() if k in self.data["items"]})
        st["review"] = {"open": True, "decided": decided}

    def review_save(self, store_id: str, decisions: dict[str, bool],
                    finish: bool = False) -> None:
        st = self.store(store_id)
        rev = st.setdefault("review", {"open": True, "decided": {}})
        for iid, avail in decisions.items():
            it = self.data["items"].get(iid)
            if not it:
                continue
            rev["decided"][iid] = bool(avail)
            if avail and store_id not in it["stores"]:
                it["stores"].append(store_id)
                it["pending"] = False
            elif not avail and store_id in it["stores"]:
                self.update_item(iid, stores=[s for s in it["stores"] if s != store_id])
        if finish:
            st.pop("review", None)

    def rename_store(self, store_id: str, name: str) -> None:
        if not name.strip():
            raise ValueError("Name fehlt")
        self.store(store_id)["name"] = name.strip()

    def set_store_order(self, store_ids: list[str]) -> None:
        """Eigene Reihenfolge der Läden (gilt bei gleicher Besuchszahl)."""
        pos = {sid: i for i, sid in enumerate(store_ids)}
        self.data["stores"].sort(key=lambda s: pos.get(s["id"], len(pos)))

    def recent_visits(self, st: dict, now: float | None = None) -> int:
        cutoff = (now or time.time()) - VISIT_WINDOW_DAYS * 86400
        return sum(1 for t in st.get("visits", []) if t >= cutoff)

    def move_store(self, store_id: str, delta: int) -> None:
        stores = self.data["stores"]
        idx = stores.index(self.store(store_id))
        new = max(0, min(len(stores) - 1, idx + delta))
        stores.insert(new, stores.pop(idx))

    def delete_store(self, store_id: str) -> None:
        st = self.store(store_id)
        self.data["stores"].remove(st)
        for it in self.data["items"].values():
            if store_id in it["stores"]:
                it["stores"].remove(store_id)
                it.get("dev", {}).pop(store_id, None)
                if not it["stores"] and it["id"] in self.data["list"]:
                    it["pending"] = True
        self.data["resort"] = [r for r in self.data["resort"] if r["store_id"] != store_id]

    # ------------------------------------------------------------------- items
    def create_item(self, name: str, stores: list[str] | None = None,
                    unit: str = "Stück", icon_id: str | None = None,
                    icon_svg: str | None = None, pending: bool | None = None) -> str:
        name = (name or "").strip()
        if not name:
            raise ValueError("Name fehlt")
        existing = self.find_by_name(name)
        if existing:
            if stores:
                self.update_item(existing, stores=list(set(self.item(existing)["stores"]) | set(stores)))
            return existing
        valid = {s["id"] for s in self.data["stores"]}
        stores = [s for s in (stores or []) if s in valid]
        iid = _new_id()
        self.data["items"][iid] = {
            "id": iid, "name": name, "stores": stores,
            "unit": unit if unit in UNITS else "Stück", "last_qty": 1,
            "icon_id": None, "dev": {},
            "pending": (not stores) if pending is None else pending,
        }
        if icon_svg:
            self.set_icon(iid, icon_id, icon_svg)
        return iid

    def update_item(self, item_id: str, name: str | None = None,
                    stores: list[str] | None = None, unit: str | None = None) -> None:
        it = self.item(item_id)
        if name is not None and name.strip():
            it["name"] = name.strip()
        if stores is not None:
            valid = {s["id"] for s in self.data["stores"]}
            new = [s for s in stores if s in valid]
            for removed in set(it["stores"]) - set(new):
                st = self.store(removed)
                if item_id in st["order"]:
                    st["order"].remove(item_id)
                it.get("dev", {}).pop(removed, None)
                self.data["resort"] = [r for r in self.data["resort"]
                                       if not (r["item_id"] == item_id and r["store_id"] == removed)]
            it["stores"] = new
            it["pending"] = not new
        if unit is not None and unit in UNITS:
            it["unit"] = unit

    def set_icon(self, item_id: str, icon_id: str | None, svg: str | None) -> None:
        it = self.item(item_id)
        if svg:
            if len(svg) > 20000:
                raise ValueError("Symbol zu groß")
            self.data["icons"][item_id] = svg
            it["icon_id"] = icon_id or "eigenes"
        else:
            self.data["icons"].pop(item_id, None)
            it["icon_id"] = None
        self.data["icon_rev"] += 1

    def delete_item(self, item_id: str) -> None:
        self.item(item_id)
        self.data["items"].pop(item_id)
        self.data["list"].pop(item_id, None)
        self.data["recent"].pop(item_id, None)
        if self.data["icons"].pop(item_id, None) is not None:
            self.data["icon_rev"] += 1
        for st in self.data["stores"]:
            if item_id in st["order"]:
                st["order"].remove(item_id)
            st["trip"]["seq"] = [e for e in st["trip"]["seq"] if e[0] != item_id]
        self.data["resort"] = [r for r in self.data["resort"] if r["item_id"] != item_id]

    def merge_items(self, source_id: str, target_id: str) -> None:
        if source_id == target_id:
            return
        src, tgt = self.item(source_id), self.item(target_id)
        tgt["stores"] = list(dict.fromkeys(tgt["stores"] + src["stores"]))
        tgt["pending"] = not tgt["stores"]
        if src.get("photo") and not tgt.get("photo"):
            tgt["photo"] = src["photo"]
        for st in self.data["stores"]:
            order = st["order"]
            if source_id in order:
                if target_id in order:
                    order.remove(source_id)
                else:
                    order[order.index(source_id)] = target_id
        if source_id in self.data["list"]:
            for a in self.data["list"][source_id]["amounts"]:
                self.add_to_list(target_id, a["qty"], a["unit"], a.get("source") or MANUAL,
                                 remember=False)
        if target_id not in self.data["icons"] and source_id in self.data["icons"]:
            self.set_icon(target_id, src.get("icon_id"), self.data["icons"][source_id])
        self.delete_item(source_id)

    # -------------------------------------------------------------------- list
    def add_to_list(self, item_id: str, qty: float | None = None, unit: str | None = None,
                    source: str | None = None, remember: bool = True,
                    note: str | None = None) -> None:
        it = self.item(item_id)
        unit = unit if unit in UNITS else it.get("unit", "Stück")
        qty = float(qty) if qty not in (None, "") else float(it.get("last_qty") or 1)
        if qty <= 0:
            raise ValueError("Menge muss größer 0 sein")
        source = source or MANUAL
        entry = self.data["list"].setdefault(item_id, {"amounts": [], "added": time.time()})
        if note is not None and str(note).strip():
            entry["note"] = str(note).strip()[:200]      # gilt nur bis zum Abhaken
        for a in entry["amounts"]:
            if a["unit"] == unit and a.get("source") == source:
                a["qty"] = round(a["qty"] + qty, 3)
                break
        else:
            entry["amounts"].append({"qty": qty, "unit": unit, "source": source})
        if remember and source == MANUAL:
            it["unit"] = unit
            it["last_qty"] = qty

    def set_amounts(self, item_id: str, amounts: list[dict], note: str | None = None) -> None:
        self.item(item_id)
        clean = []
        for a in amounts:
            q = float(a.get("qty") or 0)
            u = a.get("unit") if a.get("unit") in UNITS else "Stück"
            if q > 0:
                clean.append({"qty": q, "unit": u, "source": a.get("source") or MANUAL})
        if not clean:
            self.data["list"].pop(item_id, None)
            return
        entry = self.data["list"].setdefault(item_id, {"amounts": [], "added": time.time()})
        entry["amounts"] = clean
        if note is not None:
            if str(note).strip():
                entry["note"] = str(note).strip()[:200]
            else:
                entry.pop("note", None)
        if len(clean) == 1:
            it = self.item(item_id)
            it["unit"], it["last_qty"] = clean[0]["unit"], clean[0]["qty"]

    def remove_from_list(self, item_id: str) -> dict | None:
        """Entfernen ohne Lerneffekt."""
        return self.data["list"].pop(item_id, None)

    def restore_entry(self, item_id: str, entry: dict) -> None:
        self.item(item_id)
        self.data["list"][item_id] = entry

    def remove_source(self, source: str) -> None:
        for iid in list(self.data["list"]):
            entry = self.data["list"][iid]
            entry["amounts"] = [a for a in entry["amounts"] if a.get("source") != source]
            if not entry["amounts"]:
                del self.data["list"][iid]

    def clear_list(self) -> None:
        self.data["list"].clear()

    # ------------------------------------------------------------- abhaken
    def check(self, item_id: str, store_id: str, ts: float | None = None) -> None:
        ts = float(ts or time.time())
        st = self.store(store_id)
        entry = self.data["list"].pop(item_id, None)
        if entry is None:
            return
        self.data["recent"][item_id] = {"entry": entry, "store_id": store_id, "ts": ts}
        trip = st["trip"]
        if trip["seq"] and ts - trip["last_ts"] > TRIP_GAP_SECONDS:
            self.close_trip(store_id)
        trip["seq"].append([item_id, ts])
        trip["seq"].sort(key=lambda e: e[1])
        trip["last_ts"] = max(trip["last_ts"], ts)
        st["finish_pending"] = max(float(st.get("finish_pending") or 0), ts)   # „Einkauf beenden“ steht noch aus

    def undo_check(self, item_id: str) -> None:
        rec = self.data["recent"].pop(item_id, None)
        if not rec:
            return
        self.data["list"][item_id] = rec["entry"]
        for st in self.data["stores"]:
            had = any(e[0] == item_id for e in st["trip"]["seq"])
            st["trip"]["seq"] = [e for e in st["trip"]["seq"] if e[0] != item_id]
            if had and not st["trip"]["seq"]:
                st.pop("finish_pending", None)

    def close_stale_trips(self, now: float | None = None) -> bool:
        now = now or time.time()
        changed = False
        for st in self.data["stores"]:
            if st["trip"]["seq"] and now - st["trip"]["last_ts"] > TRIP_GAP_SECONDS:
                self.close_trip(st["id"])
                changed = True
        # alte Rückgängig-Infos aufräumen
        self.data["recent"] = {k: v for k, v in self.data["recent"].items()
                               if now - v["ts"] < 6 * 3600}
        return changed

    # ------------------------------------------------ Reihenfolge lernen
    # Für jedes Artikelpaar, das zusammen gekauft wurde, wird gezählt, welcher
    # Artikel zuerst abgehakt wurde. Daraus wird die Reihenfolge berechnet:
    # - unter 5 Beobachtungen gilt die Mehrheit (bei Gleichstand die letzte),
    #   jede neue Beobachtung wirkt sofort
    # - ab 5 Mal gleicher Richtung gilt das Paar als sicher
    # - ein sicheres Paar dreht sich erst, wenn es 5 Mal in Folge anders abgehakt
    #   wurde und die Nachfrage bestätigt ist
    # - nie gesehene Paare werden über andere Paare erschlossen (A<B, B<C -> A<C),
    #   sonst bleibt die bisherige Reihenfolge
    # Ein Paar: [zuerst_a, zuerst_b, sicher (0/1/-1), gegen_sicher, zuletzt (1/-1), Einkauf-Nr.]

    @staticmethod
    def _pair_key(first: str, second: str) -> tuple[str, int]:
        return (f"{first}|{second}", 1) if first < second else (f"{second}|{first}", -1)

    def _migrate_pairs(self, st: dict) -> None:
        """Bisher gelernte Reihenfolge als schwache Startwerte übernehmen."""
        if "pairs" in st:
            return
        pairs: dict[str, list[int]] = {}
        order = st.get("order", [])
        for i, a in enumerate(order):
            for b in order[i + 1:]:
                key, sgn = self._pair_key(a, b)
                p = pairs.setdefault(key, [0, 0, 0, 0, 0, 0])
                p[0 if sgn == 1 else 1] += 1
                p[4] = sgn
        st["pairs"] = pairs
        st.pop("prov", None)

    def _observe(self, st: dict, first: str, second: str) -> bool:
        """Beobachtung „first vor second“. True = sicheres Paar 5x widersprochen."""
        key, sgn = self._pair_key(first, second)
        p = st["pairs"].setdefault(key, [0, 0, 0, 0, 0, 0])
        while len(p) < 6:
            p.append(0)
        p[0 if sgn == 1 else 1] += 1
        p[4] = sgn
        p[5] = st.get("trip_no", 0)
        if p[2] == 0:
            n_dir = p[0] if sgn == 1 else p[1]
            n_other = p[1] if sgn == 1 else p[0]
            if n_dir >= SURE_COUNT and n_dir > n_other:
                p[2], p[3] = sgn, 0
            return False
        if p[2] == sgn:
            p[3] = 0
            return False
        p[3] += 1
        return p[3] >= RESORT_THRESHOLD

    def _rebuild_order(self, st: dict, store_id: str, hints: dict[str, float]) -> None:
        """Reihenfolge aus den Paaren berechnen (stärkste Paare zuerst, ohne Widersprüche)."""
        nodes = [i for i in st["order"] if i in self.data["items"]]
        node_set = set(nodes)
        hint = {iid: hints.get(iid, idx) for idx, iid in enumerate(nodes)}
        edges = []
        for key, p in st["pairs"].items():
            a, b = key.split("|")
            if a not in node_set or b not in node_set:
                continue
            recent = (p[5] if len(p) > 5 else 0) / 1e6      # bei Gleichstand gewinnt das Neuere
            if p[2]:
                d, strength = p[2], 1_000_000 + p[0] + p[1] + recent
            elif p[0] != p[1]:
                d, strength = (1 if p[0] > p[1] else -1), abs(p[0] - p[1]) * 100 + recent
            else:
                d, strength = p[4] or 1, recent
            edges.append((strength, a, b) if d == 1 else (strength, b, a))
        edges.sort(key=lambda e: -e[0])
        succ: dict[str, set[str]] = {n: set() for n in nodes}

        def reaches(src: str, dst: str) -> bool:
            stack, seen = [src], {src}
            while stack:
                n = stack.pop()
                if n == dst:
                    return True
                for m in succ[n]:
                    if m not in seen:
                        seen.add(m)
                        stack.append(m)
            return False

        for _s, u, v in edges:
            if v in succ[u]:
                continue
            if not reaches(v, u):          # kein Widerspruch zu stärkeren Paaren
                succ[u].add(v)
        indeg = {n: 0 for n in nodes}
        for u in nodes:
            for v in succ[u]:
                indeg[v] += 1
        ready = [(hint[n], n) for n in nodes if indeg[n] == 0]
        heapq.heapify(ready)
        out: list[str] = []
        while ready:
            _h, n = heapq.heappop(ready)
            out.append(n)
            for v in succ[n]:
                indeg[v] -= 1
                if indeg[v] == 0:
                    heapq.heappush(ready, (hint[v], v))
        st["order"] = out

    def close_trip(self, store_id: str) -> None:
        """Wertet einen abgeschlossenen Einkauf aus und lernt die Reihenfolge."""
        st = self.store(store_id)
        seq_raw = st["trip"]["seq"]
        st["trip"] = {"last_ts": 0, "seq": []}
        seq: list[str] = []
        for iid, _ts in seq_raw:
            it = self.data["items"].get(iid)
            if it and store_id in it["stores"] and iid not in seq:
                seq.append(iid)
        if not seq:
            return
        st["uses"] = st.get("uses", 0) + 1
        visits = st.setdefault("visits", [])
        visits.append(max(ts for _i, ts in seq_raw))
        del visits[:-MAX_VISITS]
        self._migrate_pairs(st)
        st["trip_no"] = st.get("trip_no", 0) + 1

        # neue Artikel einordnen: hinter den Vorgänger im Einkauf, sonst vor den
        # Nachfolger, sonst ans Ende (bis Paare mehr wissen)
        order = st["order"]
        hints = {iid: float(i) for i, iid in enumerate(order)}
        for k, iid in enumerate(seq):
            if iid in hints:
                continue
            prev = next((hints[j] for j in reversed(seq[:k]) if j in hints), None)
            nxt = next((hints[j] for j in seq[k + 1:] if j in hints and j in order), None)
            if prev is not None:
                hints[iid] = prev + 0.001
            elif nxt is not None:
                hints[iid] = nxt - 0.5
            else:
                hints[iid] = len(order) + k
            order.append(iid)

        # alle Paare dieses Einkaufs zählen
        contra: list[tuple[str, str]] = []
        for i, a in enumerate(seq):
            for b in seq[i + 1:]:
                if self._observe(st, a, b):
                    contra.append((a, b))

        # Paare gelöschter Artikel aufräumen
        items = self.data["items"]
        st["pairs"] = {k: v for k, v in st["pairs"].items()
                       if all(x in items for x in k.split("|"))}

        self._rebuild_order(st, store_id, hints)
        if contra:
            self._ask_resort(st, store_id, seq, contra)

    def _ask_resort(self, st: dict, store_id: str, seq: list[str],
                    contra: list[tuple[str, str]]) -> None:
        """Eine Nachfrage pro gewandertem Artikel: „X vor/nach Y neu einsortieren?“"""
        order = st["order"]
        opos = {iid: i for i, iid in enumerate(order)}
        pending = {r["item_id"] for r in self.data["resort"] if r["store_id"] == store_id}
        rest = list(contra)
        while rest:
            count: dict[str, int] = {}
            for a, b in rest:
                count[a] = count.get(a, 0) + 1
                count[b] = count.get(b, 0) + 1

            def plan(m: str) -> tuple[str | None, str | None, int]:
                pairs = [pr for pr in rest if m in pr]
                partners = [b if a == m else a for a, b in pairs]
                m_first = sum(1 for a, _b in pairs if a == m) * 2 >= len(pairs)
                if m_first:     # gehört vor die Partner
                    ref = min(partners, key=lambda x: opos.get(x, 0))
                    return ref, None, abs(opos.get(m, 0) - opos.get(ref, 0))
                ref = max(partners, key=lambda x: opos.get(x, 0))
                return None, ref, abs(opos.get(m, 0) - opos.get(ref, 0))

            moved = max(count, key=lambda x: (x in pending, count[x], -plan(x)[2], -seq.index(x)))
            before, after, _dist = plan(moved)
            mine = [pr for pr in rest if moved in pr]
            rest = [pr for pr in rest if moved not in pr]
            req = next((r for r in self.data["resort"]
                        if r["item_id"] == moved and r["store_id"] == store_id), None)
            if req is None:
                req = {"item_id": moved, "store_id": store_id, "pairs": []}
                self.data["resort"].append(req)
            req["before"], req["after"] = before, after
            known = {tuple(x) for x in req.get("pairs", [])}
            req["pairs"] = [list(x) for x in known | set(mine)]
            pending.add(moved)

    def resolve_resort(self, item_id: str, store_id: str, accept: bool) -> None:
        req = next((r for r in self.data["resort"]
                    if r["item_id"] == item_id and r["store_id"] == store_id), None)
        if not req:
            return
        self.data["resort"].remove(req)
        st = self.store(store_id)
        if "pairs" in req:                                   # Paar-Modell
            self._migrate_pairs(st)
            for first, second in req["pairs"]:
                key, _sgn = self._pair_key(first, second)
                if key in st["pairs"]:
                    st["pairs"][key][3] = 0
            if not accept:
                return
            # Artikel an die neue Stelle setzen und diese Stelle als sicher merken
            order = [i for i in st["order"] if i != item_id]
            before, after = req.get("before"), req.get("after")
            if before in order:
                idx = order.index(before)
            elif after in order:
                idx = order.index(after) + 1
            else:
                idx = 0
            order.insert(idx, item_id)
            for pos, other in enumerate(order):
                if other == item_id:
                    continue
                first, second = (other, item_id) if pos < idx else (item_id, other)
                key, sgn = self._pair_key(first, second)
                p = st["pairs"].setdefault(key, [0, 0, 0, 0, 0, 0])
                while len(p) < 6:
                    p.append(0)
                if sgn == 1:
                    p[0], p[1] = max(p[0], p[1], SURE_COUNT), 0
                else:
                    p[0], p[1] = 0, max(p[0], p[1], SURE_COUNT)
                p[2], p[3], p[4], p[5] = sgn, 0, sgn, st.get("trip_no", 0)
            st["order"] = order
            return
        # ältere Nachfragen (vor 1.4.0)
        it = self.data["items"].get(item_id)
        if it:
            it.get("dev", {}).pop(store_id, None)
        if not accept or not it:
            return
        order = st["order"]
        if item_id in order:
            order.remove(item_id)
        after = req.get("after")
        idx = order.index(after) + 1 if after in order else 0
        order.insert(idx, item_id)

    # --------------------------------------------------------------- settings
    def set_settings(self, background: str | None = None, image: str | None = None,
                     dim: int | None = None, media: str | None = None,
                     theme: str | None = None, lang: str | None = None,
                     user_id: str | None = None, for_all: bool = False) -> None:
        """Einstellungen speichern.

        Mit user_id landen Design, Hintergrund und Darstellung beim jeweiligen
        HA-Benutzer. for_all=True macht sie zur Grundeinstellung für alle, die
        nichts Eigenes gewählt haben (der eigene Eintrag folgt dann wieder ihr).
        Die Sprache gehört immer zum Benutzer.
        """
        glob = self.data["settings"]
        users = glob.setdefault("users", {})
        uid = str(user_id)[:64] if user_id else None
        if uid and not for_all:
            st = users.setdefault(uid, {})
        else:
            st = glob
            if uid and uid in users:   # persönliche Abweichungen aufheben, Sprache behalten
                users[uid] = {k: v for k, v in users[uid].items() if k == "lang"}
        if theme is not None and re.fullmatch(r"[a-z0-9_-]{1,40}", str(theme)):
            st["theme"] = str(theme)
        if media is not None and media in MEDIA_MODES:
            st["media"] = media
        if background is not None:
            st["background"] = str(background)[:200]
        if image is not None:
            st["image"] = str(image).strip()[:500]
        if dim is not None:
            st["dim"] = max(0, min(90, int(dim)))
        if uid and lang in ("auto", "de", "en"):
            users.setdefault(uid, {})["lang"] = lang
        for key in [k for k, v in users.items() if not v]:
            del users[key]

    # ---------------------------------------------------------------- Einkauf fertig
    def finish_shopping(self, store_id: str, **_cost) -> None:
        """„Einkauf fertig“: Einkauf sofort auswerten statt nach 90 Minuten.
        Ein Betrag wird nicht hier gespeichert, sondern (falls installiert) an die
        separate Kosten-Integration weitergegeben."""
        st = self.store(store_id)
        st.pop("finish_pending", None)
        if st["trip"]["seq"]:
            self.close_trip(store_id)

    def set_cost_transfer(self, enabled: bool) -> None:
        """Knopf „Einkauf fertig“ im Laden an/aus (Standard: an, sobald „Kosten“ installiert ist)."""
        self.data["settings"]["finish_button"] = bool(enabled)
        self.data["settings"].pop("cost_transfer", None)

    # ---------------------------------------------------------------- export
    def snapshot(self) -> dict[str, Any]:
        """Daten für die Karte (ohne Symbole und interne Felder)."""
        d = self.data
        return {
            "stores": [{"id": s["id"], "name": s["name"], "order": s["order"],
                        "uses": s.get("uses", 0), "visits90": self.recent_visits(s),
                        "review": s.get("review"), "finish_pending": s.get("finish_pending")}
                       for s in d["stores"]],
            "items": {iid: {"id": iid, "name": it["name"], "stores": it["stores"],
                            "unit": it["unit"], "last_qty": it["last_qty"],
                            "icon": bool(it.get("icon_id")), "pending": it.get("pending", False),
                            **({"photo": it["photo"]} if it.get("photo") else {})}
                      for iid, it in d["items"].items()},
            "list": d["list"],
            "resort": d["resort"],
            "icon_rev": d["icon_rev"],
            "units": UNITS,
            "settings": d["settings"],
        }
