#!/usr/bin/env python3
"""Programme profiles: what each airline or hotel programme is, where it flies, what it costs.

Reads  research/evidence/programmes/<slug>.json  (evidence, never modified)
       research/programme_words.py              (our wording and the chart tables)
Writes src/data/guide/programme-profiles.json: display fields only (no source
       names, URLs, quotes or research notes). A sibling of client.json, not part
       of it: pages read it on the server and pass one programme's tables, or the
       prices for one place, to an island.

Called once from build_guide_data.main() through add_programme_profiles().

Rules
- The evidence is validated: the file's slug, the programme registry, whole-number
  miles, a cabin on every chart row, a source on every block that says anything.
- Award prices: only chart rows whose `awards` block is `official` become figures.
  Every such row lands in exactly one table (programme_words.TABLES) or is dropped
  with a reason (CHART_DROPS); every origin and destination has an explicit entry
  in FROM / TO, which is also the only way a price is listed under a place.
- Miles & More's chart prices round trips: its rows are published as round trip.
- Everything a reader reads is ours (programme_words.PROFILES), checked against
  the evidence (`backed`), against words that read like research, and against
  the sources' own words (the same sampling as scripts/evidence-tokens.mjs).
"""
import glob
import importlib.util
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
EVIDENCE_DIR = os.path.join(HERE, "evidence", "programmes")


def _load_words():
    spec = importlib.util.spec_from_file_location("programme_words", os.path.join(HERE, "programme_words.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


W = _load_words()

SCHEMA = 1
TOP_KEYS = {"slug", "checked_on", "operator", "from_india", "in_india", "network", "awards", "rules", "good_for",
            "watch_out", "notes"}
META_KEYS = {"source_name", "source_url", "source_date", "source_quote", "confidence", "chart_source_url",
             "chart_source_quote"}
CONFIDENCE = {"official", "reported", "unverified", None}
CABINS = {"economy": "economy", "premium_economy": "premium", "premium economy": "premium", "business": "business",
          "first": "first"}
CHART_STATES = {"prices", "unread", "none"}
NIGHT_KINDS = {"from", "tiers", "value", "dynamic", "categories", "unknown"}
PROFILE_KEYS = {"line", "intro", "about", "india", "cities", "status", "partners", "pricing", "chart", "surcharges",
                "expiry", "pooling", "stopovers", "changes", "nights", "good_for", "watch_out", "backed"}
PLACE_IDS = {p[0] for p in W.PLACES}

# Words that give research away. Our copy never says where a fact came from.
READER_BANNED = re.compile(
    r"https?://|wikipedia|\bsearch summar|\bvia search|\bsources?\b|\bevidence\b|\bquoted?\b|\bfirst pass\b|"
    r"\breported(ly)?\b|\bunverified\b|\bpage\b|\bPDF\b|\bblog\b|AwardWallet|NerdWallet|CardAdvisor|Milesopedia|"
    r"OMAAT|PointHacks|livefromalounge|pointsmath|technofino|\bfetch|\bcurl\b|Playwright|\"|“|”", re.I)


def _err(errors, slug, msg):
    errors.append(f"programme profile {slug}: {msg}")


def _int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _has_content(block):
    for k, v in block.items():
        if k in META_KEYS:
            continue
        if v not in (None, "", [], {}):
            return True
    return False


def _has_source(block):
    name = block.get("source_name")
    return bool(block.get("source_url")) or bool(name and name.strip().lower() != "not read")


def load_evidence(errors):
    out = {}
    for path in sorted(glob.glob(os.path.join(EVIDENCE_DIR, "*.json"))):
        with open(path, encoding="utf-8") as fh:
            d = json.load(fh)
        slug = os.path.basename(path)[:-5]
        if d.get("slug") != slug:
            _err(errors, slug, f"slug {d.get('slug')!r} does not match the file name")
        out[slug] = d
    return out


def validate_evidence(slug, d, programme, errors):
    """The evidence's own shape: blocks, sources, miles, cabins."""
    extra = set(d) - TOP_KEYS
    if extra:
        _err(errors, slug, f"unknown keys {sorted(extra)}")
    hotel = programme["kind"] == "hotel"
    for name in ("operator", "in_india" if hotel else "from_india", "network", "awards", "rules"):
        block = d.get(name)
        if block is None:
            continue
        if not isinstance(block, dict):
            _err(errors, slug, f"{name} is not an object")
            continue
        if block.get("confidence") not in CONFIDENCE:
            _err(errors, slug, f"{name} confidence {block.get('confidence')!r}")
        if _has_content(block) and not _has_source(block):
            _err(errors, slug, f"{name} says something but names no source")
    op = d.get("operator") or {}
    if not hotel and op.get("alliance") != programme.get("alliance"):
        _err(errors, slug, f"operator alliance {op.get('alliance')!r} differs from the registry's {programme.get('alliance')!r}")
    awards = d.get("awards") or {}
    for i, r in enumerate(awards.get("chart") or []):
        where = f"awards.chart[{i}]"
        if hotel:
            if not _int(r.get("points_low")) or (r.get("points_high") is not None and not _int(r.get("points_high"))):
                _err(errors, slug, f"{where}: points are not whole numbers")
            if not r.get("category"):
                _err(errors, slug, f"{where}: no category")
            continue
        if not r.get("cabin"):
            _err(errors, slug, f"{where}: no cabin")
        elif r["cabin"] not in CABINS:
            _err(errors, slug, f"{where}: unknown cabin {r['cabin']!r}")
        if not _int(r.get("miles_one_way")) or r["miles_one_way"] <= 0:
            _err(errors, slug, f"{where}: miles_one_way {r.get('miles_one_way')!r} is not a whole number")
        if "miles_round_trip" in r:
            if not _int(r["miles_round_trip"]):
                _err(errors, slug, f"{where}: miles_round_trip is not a whole number")
            elif r["miles_round_trip"] != 2 * r.get("miles_one_way", 0):
                _err(errors, slug, f"{where}: one way is not half the round trip")
        if not (r.get("source_url") or awards.get("source_url") or awards.get("source_name")):
            _err(errors, slug, f"{where}: no source")
    for r in awards.get("starting_prices_cabin_not_stated") or []:
        if not _int(r.get("miles_one_way")):
            _err(errors, slug, "starting_prices_cabin_not_stated: miles are not whole numbers")


def _matches(row, select):
    for k, v in select.items():
        vals = v if isinstance(v, list) else [v]
        if row.get(k) not in vals:
            return False
    return True


QANTAS_ON = re.compile(r"^(.*?) \(partner table\)")


def _row_on(slug, r):
    if slug == "qantas-frequent-flyer":
        m = QANTAS_ON.match(r.get("on") or "")
        return m.group(1) if m else None
    return None


def _row_zone(slug, r, zone):
    if slug == "qantas-frequent-flyer":
        return f"Zone {r['zone']}, about {r['route_distance_miles']:,} miles"
    if slug == "air-canada-aeroplan" and r.get("row_type") == "worked_example":
        return f"About {r['distance_miles']:,} miles"
    if slug == "vietnam-lotusmiles":
        season = {"regular": "Regular period", "peak": "Peak period"}[r["season"]]
        return f"{season}" if not zone else f"{zone}, {season.lower()}"
    return zone


def build_tables(slug, d, errors):
    """The official chart, as the page's price tables. Nothing else becomes a figure."""
    awards = d.get("awards") or {}
    chart = awards.get("chart") or []
    specs = W.TABLES.get(slug, [])
    if awards.get("confidence") != "official" or not chart:
        if specs:
            _err(errors, slug, "TABLES lists tables but the programme has no official chart")
        return []
    if slug in W.CHART_DROPS:
        if specs:
            _err(errors, slug, "both dropped and tabled")
        return []
    if not specs:
        _err(errors, slug, "official chart rows but no TABLES entry (or CHART_DROPS reason)")
        return []
    froms, tos = W.FROM.get(slug, {}), W.TO.get(slug, {})
    used_from, used_to = set(), set()
    placed = [0] * len(chart)
    tables = []
    for spec in specs:
        if "drop" in spec:
            # Rows the page leaves out on purpose, with the reason in `drop`.
            for i, r in enumerate(chart):
                if _matches(r, spec["select"]):
                    placed[i] += 1
            continue
        unknown = set(spec) - {"id", "title", "note", "select", "primary", "trip"}
        if unknown:
            _err(errors, slug, f"table {spec.get('id')} has unknown keys {sorted(unknown)}")
        trip = spec.get("trip", "one-way")
        if trip not in ("one-way", "round-trip"):
            _err(errors, slug, f"table {spec['id']} trip {trip!r}")
        rows, keyed = [], {}
        india = set()
        for i, r in enumerate(chart):
            if not _matches(r, spec["select"]):
                continue
            placed[i] += 1
            if r.get("from") not in froms:
                _err(errors, slug, f"no FROM entry for {r.get('from')!r}")
                continue
            if r.get("to") not in tos:
                _err(errors, slug, f"no TO entry for {r.get('to')!r}")
                continue
            used_from.add(r["from"])
            used_to.add(r["to"])
            from_text, from_india = froms[r["from"]]
            india.add(from_india)
            to_text, zone, places = tos[r["to"]]
            bad = set(places) - PLACE_IDS
            if bad:
                _err(errors, slug, f"TO {r['to']!r} names unknown places {sorted(bad)}")
            key = (r["from"], r["to"], r.get("on"), r.get("season"), r.get("distance_miles"), r.get("route_distance_miles"))
            if key not in keyed:
                keyed[key] = {
                    "id": f"{spec['id']}-{len(rows) + 1}",
                    "from": from_text,
                    "to": to_text,
                    "zone": _row_zone(slug, r, zone),
                    "on": _row_on(slug, r),
                    "places": list(places) if from_india else [],
                    "prices": {},
                }
                rows.append(keyed[key])
            cabin = CABINS.get(r.get("cabin"))
            if not cabin:
                continue
            miles = r.get("miles_round_trip") if trip == "round-trip" else r.get("miles_one_way")
            if trip == "round-trip" and not _int(miles):
                _err(errors, slug, f"table {spec['id']} is round trip but a row has no miles_round_trip")
                continue
            if cabin in keyed[key]["prices"] and keyed[key]["prices"][cabin] != miles:
                _err(errors, slug, f"two prices for {r['to']!r} {cabin} in table {spec['id']}")
            keyed[key]["prices"][cabin] = miles
        if not rows:
            _err(errors, slug, f"table {spec['id']} selects no rows")
            continue
        if len(india) != 1:
            _err(errors, slug, f"table {spec['id']} mixes rows from India and from elsewhere")
        tables.append({"id": spec["id"], "title": spec["title"], "note": spec["note"], "trip": trip,
                       "fromIndia": india == {True}, "primary": bool(spec.get("primary")) and india == {True},
                       "rows": rows})
    for i, n in enumerate(placed):
        if n != 1:
            _err(errors, slug, f"awards.chart[{i}] lands in {n} tables (must be exactly one)")
    for k in set(froms) - used_from:
        _err(errors, slug, f"FROM entry {k!r} is not used")
    for k in set(tos) - used_to:
        _err(errors, slug, f"TO entry {k!r} is not used")
    return tables


TIER_LABEL = re.compile(r"^Free night tier (\d+)$")


def build_nights(slug, d, words, errors):
    """A hotel night: our words, plus the published tiers or the starting price when the block is official."""
    n = words.get("nights")
    if not n:
        _err(errors, slug, "a hotel programme needs `nights`")
        return None
    if n.get("kind") not in NIGHT_KINDS:
        _err(errors, slug, f"nights kind {n.get('kind')!r}")
    awards = d.get("awards") or {}
    official = awards.get("confidence") == "official"
    rows = (awards.get("chart") or []) if official else []
    out = {"kind": n["kind"], "text": n["text"], "value": n.get("value"), "from": None, "tiers": []}
    if n["kind"] == "from":
        froms = [r["points_low"] for r in rows if r.get("level") == "from"]
        if len(froms) != 1:
            _err(errors, slug, "nights kind 'from' needs exactly one official 'from' row")
        else:
            out["from"] = froms[0]
    elif n["kind"] == "tiers":
        for r in rows:
            m = TIER_LABEL.match(r.get("category") or "")
            if not m or r.get("points_high") != r.get("points_low"):
                _err(errors, slug, f"tier row {r.get('category')!r} is not a fixed tier")
                continue
            out["tiers"].append({"label": f"Tier {m.group(1)}", "points": r["points_low"]})
        if not out["tiers"]:
            _err(errors, slug, "nights kind 'tiers' but no official tiers")
    elif rows and n["kind"] not in ("value",):
        _err(errors, slug, "official hotel chart rows that the page does not show")
    if n.get("value") and not official:
        _err(errors, slug, "a points value from a block that is not official")
    return out


def _slice(text, minimum=24):
    """The same sample scripts/evidence-tokens.mjs takes."""
    if not isinstance(text, str):
        return None
    t = re.sub(r"\s+", " ", text).strip()
    if len(t) >= 40 + 32:
        return t[40:72]
    return t[:32] if len(t) >= minimum else None


def _blocks(d):
    for name in ("operator", "from_india", "in_india", "network", "awards", "rules"):
        b = d.get(name)
        if isinstance(b, dict):
            yield b


def evidence_tokens(d):
    """Text from the evidence that must never reach a page: URLs, quotes, notes, names of sources we did not confirm."""
    out = {_slice(d.get("notes"), 30)}
    for b in _blocks(d):
        out.add(b.get("source_url"))
        out.add(b.get("chart_source_url"))
        out.add(_slice(b.get("source_quote")))
        out.add(_slice(b.get("chart_source_quote")))
        if b.get("confidence") in ("reported", "unverified") and isinstance(b.get("source_name"), str) and len(b["source_name"]) >= 4 \
                and b["source_name"].strip().lower() != "not read":
            out.add(b["source_name"])
    awards = d.get("awards") or {}
    for r in list(awards.get("chart") or []) + list(awards.get("starting_prices_cabin_not_stated") or []):
        out.add(r.get("source_url"))
        out.add(_slice(r.get("source_quote")))
    return {t for t in out if t}


def _strings(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from _strings(v)
    elif isinstance(x, list):
        for v in x:
            yield from _strings(v)


def _cities(slug, d, words, hotel, errors):
    if hotel:
        return list(((d.get("in_india") or {}).get("cities")) or [])
    codes = (d.get("from_india") or {}).get("cities_served") or []
    if "cities" in words:
        if not set(words["cities"]) <= set(codes):
            _err(errors, slug, "`cities` lists a city the evidence does not")
        codes = words["cities"]
    out = []
    for c in codes:
        if c not in W.CITY:
            _err(errors, slug, f"unknown city code {c!r}: add it to CITY")
        else:
            out.append(W.CITY[c])
    return out


def display_record(slug, d, programme, errors):
    words = W.PROFILES.get(slug)
    if words is None:
        _err(errors, slug, "no PROFILES entry")
        return None
    unknown = set(words) - PROFILE_KEYS
    if unknown:
        _err(errors, slug, f"PROFILES has unknown keys {sorted(unknown)}")
    blob = json.dumps(d, ensure_ascii=False)
    for phrase in words.get("backed") or []:
        if phrase not in blob:
            _err(errors, slug, f"`backed` phrase {phrase!r} is not in the evidence")
    if len(words.get("backed") or []) < 2:
        _err(errors, slug, "`backed` needs at least two phrases from the evidence")
    hotel = programme["kind"] == "hotel"
    tables = [] if hotel else build_tables(slug, d, errors)
    nights = build_nights(slug, d, words, errors) if hotel else None
    if words.get("chart") not in CHART_STATES:
        _err(errors, slug, f"chart {words.get('chart')!r}")
    has_prices = bool(tables) or bool(nights and (nights["from"] or nights["tiers"] or nights["value"]))
    if (words.get("chart") == "prices") != has_prices:
        _err(errors, slug, f"chart is {words.get('chart')!r} but the page {'has' if has_prices else 'has no'} official prices")
    if hotel and words.get("pricing"):
        _err(errors, slug, "hotels describe `nights`, not `pricing`")
    if not hotel and not words.get("pricing"):
        _err(errors, slug, "an airline needs `pricing`")
    op = d.get("operator") or {}
    rules = d.get("rules") or {}
    for key, ev in (("expiry", ("miles_expire", "points_expire")), ("pooling", ("family_pooling",)),
                    ("stopovers", ("stopovers",)), ("changes", ("change_fees",))):
        if words.get(key) and not any(isinstance(rules.get(k), str) and rules[k] for k in ev):
            _err(errors, slug, f"{key} is written but the evidence has no {ev[0]}")
    if words.get("surcharges") and not (d.get("awards") or {}).get("surcharges"):
        _err(errors, slug, "surcharges are written but the evidence has none")
    if words.get("partners") is not None and not hotel and not d.get("network") and slug not in ("air-arabia-airrewards",):
        _err(errors, slug, "partners are written but the evidence has no network block")
    india_block = d.get("in_india") if hotel else d.get("from_india")
    if words.get("india") and not india_block:
        _err(errors, slug, "`india` is written but the evidence has no block for it")
    rec = {
        "slug": slug,
        "kind": programme["kind"],
        "asOf": d.get("checked_on"),
        "line": words["line"],
        "intro": words["intro"],
        "about": words["about"],
        "base": {"country": op.get("country"),
                 "hubs": [W.CITY[h] for h in (op.get("hubs") or []) if h in W.CITY]},
        "status": words.get("status"),
        "india": {"text": words["india"], "cities": _cities(slug, d, words, hotel, errors)} if words.get("india") else None,
        "partners": words.get("partners"),
        "awards": {"chart": words.get("chart"), "text": words.get("pricing"), "surcharges": words.get("surcharges"),
                   "tables": tables},
        "nights": nights,
        "rules": {k: words.get(k) for k in ("expiry", "pooling", "stopovers", "changes")},
        "goodFor": list(words.get("good_for") or []),
        "watchOut": list(words.get("watch_out") or []),
    }
    for h in op.get("hubs") or []:
        if h not in W.CITY:
            _err(errors, slug, f"unknown hub code {h!r}: add it to CITY")
    for s in _strings({k: v for k, v in rec.items() if k not in ("slug", "kind", "asOf")}):
        if READER_BANNED.search(s):
            _err(errors, slug, f"display text reads like research: {s!r}")
    return rec


def add_programme_profiles(client, client_banned, errors):
    """Validates the programme evidence and returns the display file's content."""
    evidence = load_evidence(errors)
    registry = {p["slug"]: p for p in client["programmes"]}
    for slug in evidence:
        if slug not in registry:
            _err(errors, slug, "evidence for a programme that is not in the registry")
    for slug in registry:
        if slug not in evidence:
            _err(errors, slug, "no evidence file")
    for table, name in ((W.PROFILES, "PROFILES"), (W.TABLES, "TABLES"), (W.TO, "TO"), (W.FROM, "FROM"),
                        (W.CHART_DROPS, "CHART_DROPS")):
        for slug in table:
            if slug not in registry:
                errors.append(f"programme profiles: {name} names unknown programme {slug}")
    tokens = set()
    for d in evidence.values():
        tokens |= evidence_tokens(d)
    out = []
    for p in client["programmes"]:
        d = evidence.get(p["slug"])
        if d is None:
            continue
        validate_evidence(p["slug"], d, p, errors)
        rec = display_record(p["slug"], d, p, errors)
        if rec is None:
            continue
        for s in _strings(rec):
            if client_banned.search(s):
                _err(errors, p["slug"], f"display text reads like evidence: {s!r}")
            for t in tokens:
                if t in s:
                    _err(errors, p["slug"], f"display text repeats the evidence ({t!r}): {s!r}")
        out.append(rec)
    dates = {d.get("checked_on") for d in evidence.values()}
    places = [{"id": i, "name": n, "region": r} for i, n, r in W.PLACES]
    return {"schema": SCHEMA, "checkedOn": max(dates) if dates else None, "places": places, "programmes": out}


def write_programme_profiles(out_dir, content):
    with open(os.path.join(out_dir, "programme-profiles.json"), "w", encoding="utf-8") as fh:
        json.dump(content, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
