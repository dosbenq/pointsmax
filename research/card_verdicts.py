#!/usr/bin/env python3
"""Card verdicts: the written lines of each card's review, checked against the facts.

Reads  research/card-verdicts.json (written by us, per card)
Checks every line against the display facts (src/data/guide/card-facts.json, as
       built in the same run) and the transfer bundle (client.json)
Writes src/data/guide/card-verdicts.json: the lines, tokens still in them, without
       the facts they rest on. The page fills the tokens from the engine
       (src/lib/guide/calc/review-verdict.ts, fillVerdict).

Each line is {"text": ..., "rests_on": [{"fact": path, "is": value} | {"fact": path, "has": text}]}.

Rules (each one fails the build):
- A line names at least one fact, and every fact it names still holds: `is` compares
  the value exactly, `has` looks for the words in it (any case). A changed fact fails
  the build instead of leaving a stale sentence.
- A figure is never typed: no digit outside a {{token}} ("per Rs 100", the unit, aside). Every token's fact is among
  the facts the line rests on (miles.P needs route.P and earn.base; programme.P needs
  route.P), so a token can only print a figure the writer checked.
- No hedging, no marketing adjectives, no words about our process, no em dashes.

Fact paths
  fees.annual(.amount|.plusGst), fees.joining..., fees.waiver.spend
  earn.base(.points|.perRupees), earn.accelerated.N(.points|.perRupees|.where|.limit|.upTo),
  earn.excluded (a list: `has` looks in each item), earn.limits, earn.values.N(.use|.rupeesPerPoint)
  milestones.N(.spend|.period|.reward|.bonusPoints)
  eligibility.inviteOnly, eligibility.income.salariedMonthly, ..., eligibility.note
  perks.loungeDomestic, perks.loungeInternational, perks.forexMarkup, perks.other (a list)
  cautions (a list of texts)
  card.availability, card.pointsName, card.bank
  route.P (the ratio today), route.P.after (after the announced change), route.P.tier, route.P.group
  notice.KIND.date, notice.KIND.text   (KIND: transfer, pooling, fee)
  routes.programmes (the programmes the card reaches with a rate, a list of slugs)
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
CONTENT = os.path.join(HERE, "card-verdicts.json")

TOKEN = re.compile(r"\{\{([a-zA-Z0-9.\-]+)\}\}")
SECTIONS = ("take", "pros", "cons", "tips")

# Rule lines a writer may omit (src/lib/guide/calc/review-verdict.ts).
RULE_IDS = {
    "best-airline", "accelerated", "alliances", "hotel", "room", "milestones", "bank-value", "fee", "lounges", "forex",
    "change", "closed", "paused", "keep", "earn-change", "fee-change", "pooling", "invitation", "no-route", "weak-miles",
    "narrow", "limit", "percent-back", "earn-unclear", "no-hotels", "no-foreign-earn", "earn-limits", "lounge-condition", "transfer-fee",
    "milestone", "waiver", "transfer", "before-change", "weak-use", "excluded",
}

HEDGES = r"may|might|could|perhaps|possibly|probably|likely|arguably|seems?|apparently|somewhat|fairly|quite|rather|generally|typically|usually|roughly|approximately|around|about|reportedly|supposedly|presumably"
MARKETING = (r"amazing|awesome|excellent|fantastic|incredible|superb|stellar|outstanding|unbeatable|unmatched|exceptional|"
             r"stunning|lucrative|luxurious|exclusive|ultimate|world-class|top-notch|best-in-class|seamless|hassle-free|"
             r"must-have|game-changer|unparalleled|phenomenal|terrific|great|wonderful|impressive|massive|huge|"
             r"jaw-dropping|unrivalled|unrivaled|blockbuster|sweet spot")
PROCESS = r"reported|trackers?|sources?|evidence|we found|we read|we checked|our research|according to|cardexpert|cardinsider|technofino"
BANNED = re.compile(rf"\b(?:{HEDGES}|{MARKETING}|{PROCESS})\b", re.I)


def _err(errors, slug, msg):
    errors.append(f"card verdicts {slug}: {msg}")


def _get(obj, parts):
    for p in parts:
        if isinstance(obj, list):
            if not p.isdigit() or int(p) >= len(obj):
                return KeyError
            obj = obj[int(p)]
        elif isinstance(obj, dict):
            if p not in obj:
                return KeyError
            obj = obj[p]
        else:
            return KeyError
    return obj


def resolve(path, facts, card, client):
    """The value at a fact path, or KeyError when the card has no such fact."""
    parts = path.split(".")
    head = parts[0]
    if head in ("fees", "earn", "milestones", "eligibility", "perks", "cautions"):
        if head == "cautions":
            return [c["text"] for c in facts.get("cautions") or []]
        return _get(facts.get(head), parts[1:]) if facts.get(head) is not None else KeyError
    if head == "direct":
        return facts.get("direct")
    if head == "card":
        return _get(card, parts[1:])
    if head == "route":
        after = parts[-1] in ("after", "tier", "group")
        prog = ".".join(parts[1:-1] if after else parts[1:])
        route = next((r for r in client["routes"] if card["slug"] in r["cards"] and r["programme"] == prog), None)
        if route is None or route.get("ratio") is None:
            return KeyError
        if parts[-1] == "after":
            return (route.get("change") or {}).get("ratio") or KeyError
        if parts[-1] == "tier":
            return route["tier"]
        if parts[-1] == "group":
            return route.get("group")
        return route["ratio"]
    if head == "notice" and len(parts) == 3:
        n = next((x for x in client["notices"] if card["slug"] in x["cards"] and x["kind"] == parts[1]), None)
        if n is None:
            return KeyError
        return {"date": n["effective"], "text": n["text"]}.get(parts[2], KeyError)
    if path == "routes.programmes":
        return sorted({r["programme"] for r in client["routes"] if card["slug"] in r["cards"] and r.get("ratio")})
    return KeyError


def _holds(value, claim):
    if "is" in claim:
        return value == claim["is"]
    if "has" in claim:
        needle = str(claim["has"]).lower()
        if isinstance(value, list):
            return any(needle in str(v).lower() for v in value)
        return needle in str(value).lower()
    return False


def _token_needs(token):
    """The fact paths a token's value comes from."""
    parts = token.split(".")
    if parts[0] == "miles":
        return [f"route.{'.'.join(parts[1:])}", "earn.base"]
    if parts[0] == "programme":
        return [f"route.{'.'.join(parts[1:])}"]
    if token == "points":
        return []
    if parts[0] == "notice":
        return [".".join(parts[:2])]
    if parts[0] == "earn" and len(parts) >= 3 and parts[1] == "accelerated" and len(parts) == 3:
        return [token]
    return [token]


def _covered(need, facts):
    return any(f == need or f.startswith(need + ".") or need.startswith(f + ".") for f in facts)


def check_line(slug, where, line, facts, card, client, errors):
    if not isinstance(line, dict) or not isinstance(line.get("text"), str) or not line["text"].strip():
        _err(errors, slug, f"{where} needs a text")
        return None
    text = line["text"]
    rests = line.get("rests_on")
    if not isinstance(rests, list) or not rests:
        _err(errors, slug, f"{where} names no fact it rests on: {text!r}")
        return None
    named = []
    for claim in rests:
        path = claim.get("fact") if isinstance(claim, dict) else None
        if not path or not ("is" in claim or "has" in claim):
            _err(errors, slug, f"{where} has a fact without a path and an `is` or `has`: {claim!r}")
            continue
        value = resolve(path, facts, card, client)
        if value is KeyError:
            _err(errors, slug, f"{where} rests on {path}, which the card no longer has: {text!r}")
            continue
        if not _holds(value, claim):
            _err(errors, slug, f"{where} rests on {path} = {claim.get('is', claim.get('has'))!r}, but it is now {value!r}: {text!r}")
        named.append(path)
    # "per Rs 100" is the unit every figure is given in, not a figure of its own.
    bare = TOKEN.sub("", text).replace("per Rs 100", "per Rs")
    if re.search(r"\d", bare):
        _err(errors, slug, f"{where} types a figure; take it from a token: {text!r}")
    if "—" in text or " - " in text:
        _err(errors, slug, f"{where} has a dash; use a colon or a full stop: {text!r}")
    m = BANNED.search(bare)
    if m:
        _err(errors, slug, f"{where} uses {m.group(0)!r} (hedging, marketing or process word): {text!r}")
    for t in TOKEN.findall(text):
        for need in _token_needs(t):
            if not _covered(need, named):
                _err(errors, slug, f"{where} prints {{{{{t}}}}} but does not rest on {need}: {text!r}")
            elif resolve(t if t.split(".")[0] == "notice" else need, facts, card, client) is KeyError:
                _err(errors, slug, f"{where} prints {{{{{t}}}}}, which the card has no value for")
    return text


def build_verdicts(card_facts, client, errors):
    """Validates research/card-verdicts.json against the facts; returns the content for src/data/guide/card-verdicts.json."""
    if not os.path.exists(CONTENT):
        return {"schema": 1, "cards": {}}
    with open(CONTENT, encoding="utf-8") as fh:
        content = json.load(fh)
    if content.get("schema") != 1 or not isinstance(content.get("cards"), dict):
        errors.append("card verdicts: unknown schema")
        return {"schema": 1, "cards": {}}
    facts_by = {f["card"]: f for f in card_facts["cards"]}
    cards_by = {c["slug"]: c for c in client["cards"]}
    out = {}
    for slug in cards_by:
        if slug not in content["cards"]:
            continue
        v = content["cards"][slug]
        facts = facts_by.get(slug) or {}
        card = cards_by[slug]
        extra = set(v) - {"best_for", "take", "pros", "cons", "tips", "omit"}
        if extra:
            _err(errors, slug, f"unknown keys {sorted(extra)}")
        rec = {}
        if "best_for" in v:
            t = check_line(slug, "best_for", v["best_for"], facts, card, client, errors)
            if t:
                rec["bestFor"] = t
        for sec in SECTIONS:
            lines = v.get(sec) or []
            texts = [check_line(slug, f"{sec}[{i}]", line, facts, card, client, errors) for i, line in enumerate(lines)]
            if texts:
                rec[sec] = [t for t in texts if t]
        if "take" in v and not 1 <= len(v["take"]) <= 3:
            _err(errors, slug, "take has one to three sentences")
        omit = v.get("omit") or []
        for o in omit:
            if o not in RULE_IDS:
                _err(errors, slug, f"omit names an unknown rule line {o!r}")
        if omit:
            rec["omit"] = omit
        out[slug] = rec
    for slug in content["cards"]:
        if slug not in cards_by:
            errors.append(f"card verdicts: unknown card {slug}")
    # Keep the file in the bundle's card order.
    return {"schema": 1, "cards": {slug: out[slug] for slug in cards_by if slug in out}}


def write_verdicts(out_dir, verdicts):
    with open(os.path.join(out_dir, "card-verdicts.json"), "w", encoding="utf-8") as fh:
        json.dump(verdicts, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
