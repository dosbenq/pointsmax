#!/usr/bin/env python3
"""Card facts: fees, earning, milestones, eligibility and perks for every card.

Reads  research/evidence/card-facts/<bank>.json  (evidence, never modified)
Adds   `card_facts` to each bank file in src/data/guide/banks/ (the full record,
       with its sources, for us and the tests)
Writes src/data/guide/card-facts.json: the display fields only (no source names,
       URLs, quotes or research notes), in the order of client.json's cards. It is
       a sibling of client.json, not part of it, so the wallet's bundle does not
       grow: pages read it on the server and pass one card's facts to an island.

Called once from build_guide_data.main() through add_card_facts(); kept in its
own module so the transfer build and this one can change independently.

Rules
- Every block (fees, earn, eligibility, perks) carries its own confidence and
  source. `official` -> confirmed (no mark), `reported` -> reported (the small
  "Reported" mark), `unconfirmed` -> unconfirmed (no figures at all).
- Amounts are whole rupees. An earn rate always has both `points` and
  `per_rupees`, or neither.
- Free text reaches the browser only after reader_text(): research asides in
  brackets are dropped and anything that still reads like research fails the
  build unless DISPLAY gives our own wording for it.
- All judgement calls are in the tables below, each checked against the
  evidence (`backed_by`) so a table cannot outlive the fact it rests on.
"""
import glob
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
FACTS_DIR = os.path.join(HERE, "evidence", "card-facts")

TIERS = {"official": "confirmed", "reported": "reported", "unconfirmed": "unconfirmed"}
SOURCE_KEYS = ("source_name", "source_url", "source_quote", "source_date")
EXTRA_SOURCE_KEYS = ("extra_sources", "also_sources")

BLOCK_KEYS = {
    "fees": {"joining", "annual", "waiver", "confidence"},
    "earn": {"points_name", "base", "accelerated", "excluded", "earn_caps", "redemption", "confidence"},
    "eligibility": {"invite_only", "income", "age", "other", "confidence"},
    "perks": {"lounge_domestic", "lounge_international", "forex_markup_percent", "other", "confidence"},
}
CARD_KEYS = {"slug", "fees", "earn", "milestones", "eligibility", "perks", "notes"}
INCOME_KEYS = {"salaried_net_monthly", "salaried_net_annual", "self_employed_itr_annual", "self_employed_net_annual", "text"}
AGE_KEYS = {"min", "max", "max_self_employed"}
RATE_KEYS = {"points", "per_rupees", "percent_back", "text"}
ACCEL_KEYS = RATE_KEYS | {"where", "cap"}
MILESTONE_KEYS = {"spend", "period", "reward", "confidence"} | set(SOURCE_KEYS)

# How a milestone's period is read. Anything not listed fails the build.
#   year     counted once a year when the year's spend reaches it
#   quarter  counted each quarter whose spend reaches it (spend spread evenly)
#   month    counted each month whose spend reaches it
#   once     a welcome or first-renewal benefit: listed, never counted
#   other    listed, never counted (a rule we do not model)
MILESTONE_PERIODS = {
    "year": "year", "anniversary year": "year", "membership year": "year", "card anniversary year": "year",
    "calendar quarter": "quarter",
    "month": "month", "calendar month": "month", "statement cycle": "month",
    "first 90 days": "once", "first renewal": "once",
    "milestone": "other", "6 months": "other", "per Rs. 1 lakh spent": "other",
    "every Rs 5 lakh, up to Rs 20 lakh a calendar year": "other",
    "single weekend purchase at Shoppers Stop, each month": "other",
}

# Bonus points in a milestone's reward: "2,500 EDGE Miles ...", "a further 5,000 Reward Points",
# "10,000 bonus Reward Points". Only these leading forms count; anything else is listed as text.
BONUS_RE = re.compile(r"^(?:an additional |a further |additional )?(\d{1,3}(?:,\d{2,3})*|\d+) (?:bonus )?"
                      r"(?:EDGE Miles|EDGE REWARDS? points|Membership Rewards points|Reward Points|Reward points|"
                      r"Bonus Travel Credits|Travel Credits|Air Miles|bonus Reward Points|RP)\b", re.I)

# Milestones whose spend figure is per transaction, with a count of transactions a month.
# The yearly picture needs the monthly spend that meets it: count x amount.
MILESTONE_MONTHLY_SPEND = {
    ("amex-india-membership-rewards-credit-card", 0): {"spend": 6000, "backed_by": "4 times on transactions of Rs. 1,500"},
    ("amex-india-gold-charge", 0): {"spend": 6000, "backed_by": "6 transactions of Rs. 1,000"},
}

# Cards that earn a programme's own currency: no transfer, the points are already the programme's.
DIRECT_EARN = {
    "hdfc-marriott-bonvoy": {"programme": "marriott-bonvoy", "backed_by": "Marriott Bonvoy Points"},
}

# A waiver whose evidence disagrees with itself is shown as Reported.
WAIVER_TIER = {
    "kotak-air-plus": {"tier": "reported", "backed_by": "the bank sources disagree"},
}

# A fee waiver that is not spend-based, in our words.
WAIVER_NOTE = {
    "axis-burgundy-private": {"text": "No annual fee for Burgundy Private clients who keep the Rs 5 crore relationship.",
                              "backed_by": "Total Relationship Value of ₹5 crore"},
    "kotak-solitaire": {"text": "No fee while you are in the Kotak Solitaire programme; Rs 25,000 a year if you leave it.",
                        "backed_by": "₹25,000 + GST"},
}

# "Who can get it": the bank's rules beyond age and income, in our words.
ELIGIBILITY_NOTE = {
    "amex-india-platinum-charge": "Resident Indian with a bank account in India and a good credit history; Amex issues cards only in the cities it lists.",
    "amex-india-platinum-reserve": "Resident Indian with a bank account in India and a good credit history; Amex issues cards only in the cities it lists.",
    "amex-india-gold-charge": "Resident Indian with a bank account in India and a good credit history; Amex issues cards only in the cities it lists.",
    "amex-india-membership-rewards-credit-card": "Resident Indian with a bank account in India and a good credit history; Amex issues cards only in the cities it lists.",
    "amex-india-platinum-travel": "Resident Indian with a bank account in India and a good credit history; Amex issues cards only in the cities it lists.",
    "amex-india-smartearn": "Resident Indian with a bank account in India and a good credit history; Amex issues cards only in the cities it lists.",
    "amex-india-centurion": "By invitation, for existing American Express customers.",
    "axis-atlas": "Resident of India. Axis calls its criteria indicative.",
    "axis-magnus": "Resident of India. Axis calls its criteria indicative.",
    "axis-magnus-for-burgundy": "Needs an Axis Burgundy relationship: for example Rs 10 lakh average balance, Rs 30 lakh total relationship value, or a salary credit above Rs 3 lakh a month.",
    "axis-burgundy-private": "For Burgundy Private clients: Rs 5 crore total relationship value, or a salary credit of Rs 10 lakh a month.",
    "axis-horizon": "Resident of India. Axis calls its criteria indicative.",
    "axis-select": "Axis calls its criteria indicative.",
    "axis-privilege": "Axis calls its criteria indicative.",
    "axis-indianoil-premium": "Resident of India.",
    "hdfc-diners-club-black-metal": "Indian nationals only.",
    "hdfc-regalia-gold": "Indian nationals only. Salaried in government: Rs 1 lakh a month is enough.",
    "hdfc-bizpower": "For self-employed people only.",
    "hdfc-bizblack": "For self-employed people only, with a deposit or loan relationship with HDFC Bank.",
    "hdfc-millennia": "Indian nationals only.",
    "hdfc-diners-privilege": "Indian nationals only.",
    "hdfc-shoppers-stop-black": "Indian nationals only.",
    "hdfc-marriott-bonvoy": "Indian nationals only.",
    "hdfc-tata-neu-infinity": "Indian nationals only.",
    "hdfc-tata-neu-plus": "Indian nationals only.",
    "icici-emeralde-private-metal": "By invitation, through your ICICI Bank relationship manager.",
    "kotak-solitaire": "For members of the Kotak Solitaire banking programme.",
}

# Lines for "Watch out for", each backed by the card's own evidence notes.
CAUTIONS = {
    "hdfc-regalia-first": [{"kind": "paused", "tier": "confirmed", "backed_by": "new applications for the Regalia First Credit Card are not being accepted",
                            "text": "HDFC Bank is not taking new applications for this card."}],
    "hdfc-infinia": [{"kind": "keep", "tier": "reported", "backed_by": "Rs 18 lakh",
                      "text": "Since 1 Apr 2026, holders must spend Rs 18 lakh a financial year, or keep Rs 50 lakh with HDFC Bank, to keep the card."}],
    "axis-magnus": [{"kind": "earn-change", "tier": "confirmed", "backed_by": "from 1 Jan 2027 the accelerated rate drops",
                     "text": "Axis has announced lower earning on spends above Rs 1.5 lakh a month from 1 Jan 2027."}],
    "axis-magnus-for-burgundy": [{"kind": "earn-change", "tier": "confirmed", "backed_by": "from 1 Jan 2027 accelerated earn becomes",
                                  "text": "Axis has announced lower earning on spends above Rs 1.5 lakh a month from 1 Jan 2027."}],
}
# Applied to every card whose notes carry the phrase.
PAUSED_PHRASE = "temporarily pausing the acceptance of new card applications"
PAUSED_TEXT = "American Express has paused new card applications in India for now."

# Research asides in brackets, dropped from reader text.
ASIDE = re.compile(r"\s*\((?=[^()]*\b(?:page|says?|said|T&Cs?|PDF|notice|FAQ|typo|reported|trackers?|calculator|"
                   r"graphic|source|features|table|MCCs?|stated|wording|bank)\b)[^()]*\)", re.I)
SUBS = [(re.compile(r"\bT&Cs apply\b"), "terms apply"), (re.compile(r"\bupto\b", re.I), "up to"),
        (re.compile(r"₹\s?"), "Rs "), (re.compile(r"\bRs\.\s?"), "Rs "), (re.compile(r"\bINR\s?"), "Rs "),
        (re.compile(r"\s{2,}"), " ")]
READER_BANNED = re.compile(r"https?://|\bpage\b|\bsays?\b|\bT&Cs?\b|\bPDF\b|\bFAQ\b|\btypo\b|\btrackers?\b|"
                           r"\bsources?\b|\bevidence\b|\bquoted?\b|\bnot resolved\b|\brecorded\b|CardInsider|"
                           r"CardExpert|TechnoFino|PointsMath|\bnotice\b|\"|“|”|'[^']{12,}'", re.I)

# Our own wording where a field's text cannot be cleaned by rule. Key: (slug, path). None drops the text.
DISPLAY = {
    ("hdfc-infinia", "earn.accelerated[0].where"): "SmartBuy (hotels 10X, flights 5X)",
    ("hdfc-infinia", "earn.accelerated[0].cap"): "15,000 bonus points a month across SmartBuy; brand vouchers 3,000 a month within that",
    ("hdfc-infinia", "earn.earn_caps"): "Insurance 10,000 points a month; grocery, utilities and telecom 2,000 each; at most 2,00,000 points a statement cycle.",
    ("hdfc-diners-club-black", "earn.accelerated[1].cap"): "1,000 points a day",
    ("hdfc-regalia-gold", "earn.earn_caps"): "At most 50,000 points a statement cycle; grocery and insurance 2,000 points a month each.",
    ("hdfc-regalia-gold", "earn.redemption[1].use"): "SmartBuy flights and hotels",
    ("hdfc-regalia-first", "earn.earn_caps"): None,
    ("hdfc-regalia-first", "earn.excluded[3]"): "rent and education payments",
    ("hdfc-bizpower", "earn.earn_caps"): "Insurance 2,000 points a month; UPI 500 a month; grocery 2,000 a month.",
    ("hdfc-bizblack", "earn.earn_caps"): "At most 1,50,000 points a statement cycle; insurance 5,000 a month; utilities and telecom 2,000 a month each.",
    ("hdfc-millennia", "earn.earn_caps"): "At most 1,000 CashPoints a statement cycle on each of the 5% and 1% categories.",
    ("hdfc-marriott-bonvoy", "earn.earn_caps"): None,
    ("hdfc-marriott-bonvoy", "perks.lounge_international"): "12 a year",
    ("hdfc-millennia", "perks.lounge_domestic"): None,
    ("hdfc-millennia", "perks.lounge_international"): None,
    ("hdfc-tata-neu-plus", "perks.lounge_international"): None,
    ("hdfc-tata-neu-infinity", "perks.lounge_international"): "4 a year (1 a quarter) outside India",
    ("hdfc-regalia-first", "perks.lounge_domestic"): "None (stopped from 1 Dec 2023)",
    ("hdfc-regalia-first", "perks.lounge_international"): "None (stopped from 1 Dec 2023)",
    ("hdfc-superia", "perks.lounge_international"): "Priority Pass membership",
    ("amex-india-platinum-travel", "perks.lounge_international"): "Priority Pass membership; you pay for each visit",
    ("hdfc-diners-privilege", "perks.lounge_international"): "1 of the 3 vouchers a quarter can be used abroad",
    ("amex-india-platinum-travel", "perks.lounge_domestic"): "2 a quarter, after Rs 1 lakh of spends in the quarter before",
    ("amex-india-platinum-charge", "perks.lounge_domestic"): "Domestic lounges in the Global Lounge Collection; no visit limit stated",
    ("amex-india-platinum-charge", "perks.lounge_international"): "Global Lounge Collection: 1,550+ lounges, including Centurion Lounges and Priority Pass; no visit limit stated",
    ("hdfc-diners-club-black", "milestones[0].reward"): "Memberships for a year: Club Marriott, Amazon Prime, Times Prime and MMT Black; Swiggy One for 3 months",
    ("axis-select", "perks.other[0]"): "Welcome: 10,000 EDGE Reward Points (Rs 2,000 on the catalogue) on the first transaction; not for lifetime-free or Burgundy cards",
    ("axis-privilege", "milestones[0].reward"): "10,000 more EDGE Reward Points (Rs 2,000 on the catalogue)",
    ("axis-indianoil-premium", "perks.lounge_domestic"): "2 a quarter, at selected airports in India",
    ("icici-emeralde-private-metal", "earn.earn_caps"): "Grocery, utilities and education earn at most 1,000 points each a statement cycle; insurance at most 5,000.",
    ("icici-times-black", "milestones[3].reward"): "A night at an Ayatana or Lohono luxury stay, worth Rs 20,000",
    ("axis-atlas", "milestones[0].reward"): "2,500 EDGE Miles",
    ("axis-atlas", "milestones[1].reward"): "2,500 more EDGE Miles, and Gold tier",
    ("axis-atlas", "milestones[2].reward"): "5,000 more EDGE Miles, and Platinum tier",
    ("hdfc-marriott-bonvoy", "perks.other[2]"): None,
    ("axis-magnus", "earn.accelerated[1].cap"): None,
    ("axis-magnus-for-burgundy", "earn.accelerated[1].cap"): None,
    ("axis-atlas", "earn.accelerated[0].cap"): "On up to Rs 2 lakh of spends a month; 2 EDGE Miles per Rs 100 after that",
    ("kotak-air-plus-prime", "earn.redemption[1]"): None,
    ("kotak-air", "earn.earn_caps"): "No limit on base earning. Air Miles expire after 3 years.",
    ("kotak-solitaire", "earn.earn_caps"): "Air Miles expire after 3 years; each spend is rounded down to a multiple of Rs 100.",
    ("amex-india-smartearn", "earn.earn_caps"): None,
    ("axis-reserve", "earn.earn_caps"): None,
    ("axis-select", "earn.earn_caps"): None,
    ("axis-magnus", "earn.earn_caps"): None,
    ("axis-magnus-for-burgundy", "earn.earn_caps"): None,
    ("hdfc-moneyback", "earn.earn_caps"): "At most 500 points a statement cycle.",
    ("hdfc-moneyback", "earn.accelerated[0].cap"): "At most 500 points a statement cycle",
    ("icici-times-black", "earn.accelerated[0].where"): "International spends",
    ("hdfc-diners-club-black-metal", "earn.accelerated[0].where"): "SmartBuy hotel bookings",
    ("hdfc-diners-club-black-metal", "earn.accelerated[1].where"): "SmartBuy flight bookings",
    ("hdfc-diners-club-black-metal", "earn.accelerated[2].where"): "Weekend dining at standalone restaurants",
    ("axis-reserve", "perks.other[2]"): "Complimentary golf rounds and EazyDiner Prime membership",
}


def _err(errors, slug, msg):
    errors.append(f"card facts {slug}: {msg}")


def reader_text(text, slug, path, errors):
    """Text a reader may see: our override, or the evidence text without research asides."""
    if (slug, path) in DISPLAY:
        return DISPLAY[(slug, path)]
    if text is None:
        return None
    s = ASIDE.sub("", text)
    for rx, rep in SUBS:
        s = rx.sub(rep, s)
    s = s.strip().rstrip(";,")
    if READER_BANNED.search(s):
        _err(errors, slug, f"{path} reads like research, give it our own words in DISPLAY: {s!r}")
    return s or None


def _int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _num(v):
    return (isinstance(v, (int, float))) and not isinstance(v, bool)


def _sources(block):
    """The block's sources as one list, primary first, whichever key the researcher used."""
    out = []
    if block.get("source_name") or block.get("source_url"):
        out.append({k.replace("source_", ""): block.get(k) for k in SOURCE_KEYS})
    for key in EXTRA_SOURCE_KEYS:
        for s in block.get(key) or []:
            out.append({k.replace("source_", ""): s.get(k) for k in SOURCE_KEYS})
    return out


def _check_block(slug, name, block, errors):
    if block is None:
        return
    allowed = BLOCK_KEYS[name] | set(SOURCE_KEYS) | set(EXTRA_SOURCE_KEYS)
    extra = set(block) - allowed
    if extra:
        _err(errors, slug, f"{name} has unknown keys {sorted(extra)}")
    if block.get("confidence") not in TIERS:
        _err(errors, slug, f"{name} confidence {block.get('confidence')!r}")
    # An unconfirmed block holds nulls; it still names where we looked, but may have nothing to quote.
    needed = ("source_name", "source_url") if block.get("confidence") == "unconfirmed" else ("source_name", "source_url", "source_quote")
    for k in needed:
        if not block.get(k):
            _err(errors, slug, f"{name} is not null but has no {k}")
    for s in _sources(block):
        if not s.get("url") or not str(s["url"]).startswith("http"):
            _err(errors, slug, f"{name} has a source without a URL")


def _check_rate(slug, where, r, keys, errors):
    extra = set(r) - keys
    if extra:
        _err(errors, slug, f"{where} has unknown keys {sorted(extra)}")
    p, per = r.get("points"), r.get("per_rupees")
    if p is not None and not _num(p):
        _err(errors, slug, f"{where} points {p!r} is not a number")
    if per is not None and not _int(per):
        _err(errors, slug, f"{where} per_rupees {per!r} is not a whole number of rupees")
    if p is not None and per is None:
        _err(errors, slug, f"{where} has points but no per_rupees")
    if "percent_back" in r and not _num(r["percent_back"]):
        _err(errors, slug, f"{where} percent_back {r['percent_back']!r}")


def _check_amount(slug, where, v, errors):
    if v is not None and not (_int(v) and v >= 0):
        _err(errors, slug, f"{where} {v!r} is not a whole number of rupees")


def validate_card(c, known, errors):
    slug = c.get("slug")
    if slug not in known:
        _err(errors, slug, "unknown card slug")
        return
    extra = set(c) - CARD_KEYS
    if extra:
        _err(errors, slug, f"unknown keys {sorted(extra)}")
    for name in BLOCK_KEYS:
        _check_block(slug, name, c.get(name), errors)
    fees = c.get("fees")
    if fees:
        for k in ("joining", "annual"):
            if fees.get(k) is not None:
                _check_amount(slug, f"fees.{k}.amount", fees[k].get("amount"), errors)
                if fees[k].get("amount") is None:
                    _err(errors, slug, f"fees.{k} has no amount")
        if fees.get("waiver"):
            _check_amount(slug, "fees.waiver.spend", fees["waiver"].get("spend"), errors)
    earn = c.get("earn")
    if earn:
        _check_rate(slug, "earn.base", earn.get("base") or {}, RATE_KEYS, errors)
        for i, a in enumerate(earn.get("accelerated") or []):
            _check_rate(slug, f"earn.accelerated[{i}]", a, ACCEL_KEYS, errors)
        for i, r in enumerate(earn.get("redemption") or []):
            v = r.get("rupees_per_point")
            if v is not None and not (_num(v) and 0 < v <= 10):
                _err(errors, slug, f"earn.redemption[{i}] rupees_per_point {v!r}")
        if earn.get("confidence") == "unconfirmed" and (earn.get("base") or {}).get("points") is not None:
            _err(errors, slug, "earn is unconfirmed but has a base rate")
    for i, m in enumerate(c.get("milestones") or []):
        extra = set(m) - MILESTONE_KEYS
        if extra:
            _err(errors, slug, f"milestones[{i}] has unknown keys {sorted(extra)}")
        _check_amount(slug, f"milestones[{i}].spend", m.get("spend"), errors)
        if m.get("period") not in MILESTONE_PERIODS:
            _err(errors, slug, f"milestones[{i}] period {m.get('period')!r} has no rule in MILESTONE_PERIODS")
        if m.get("confidence") is not None:
            if m["confidence"] not in TIERS:
                _err(errors, slug, f"milestones[{i}] confidence {m['confidence']!r}")
            if not m.get("source_url") or not m.get("source_quote"):
                _err(errors, slug, f"milestones[{i}] has a confidence but no source")
        elif not (c.get("earn") or c.get("fees")):
            _err(errors, slug, f"milestones[{i}] has no source of its own and no block to take one from")
    el = c.get("eligibility")
    if el:
        inc = el.get("income") or {}
        if set(inc) - INCOME_KEYS:
            _err(errors, slug, f"eligibility.income has unknown keys {sorted(set(inc) - INCOME_KEYS)}")
        for k in INCOME_KEYS - {"text"}:
            _check_amount(slug, f"eligibility.income.{k}", inc.get(k), errors)
        age = el.get("age") or {}
        if set(age) - AGE_KEYS:
            _err(errors, slug, f"eligibility.age has unknown keys {sorted(set(age) - AGE_KEYS)}")
        for k in AGE_KEYS:
            if age.get(k) is not None and not (_int(age[k]) and 16 <= age[k] <= 100):
                _err(errors, slug, f"eligibility.age.{k} {age[k]!r}")
        if el.get("invite_only") not in (True, False, None):
            _err(errors, slug, "eligibility.invite_only must be true, false or null")
    perks = c.get("perks")
    if perks and perks.get("forex_markup_percent") is not None and not (_num(perks["forex_markup_percent"]) and 0 <= perks["forex_markup_percent"] <= 5):
        _err(errors, slug, f"perks.forex_markup_percent {perks['forex_markup_percent']!r}")


def _backed(slug, text, needle, errors, what):
    if needle not in (text or ""):
        _err(errors, slug, f"{what}: the evidence no longer says {needle!r}")
        return False
    return True


def _evidence_text(c):
    return json.dumps(c, ensure_ascii=False)


# ---------------------------------------------------------------------------
# The full record (bank files) and the display record (client.json)
# ---------------------------------------------------------------------------

def full_record(c):
    """The evidence, normalised: one `sources` list per block instead of extra_sources / also_sources."""
    out = {"slug": c["slug"]}
    for name in ("fees", "earn", "eligibility", "perks"):
        b = c.get(name)
        if b is None:
            out[name] = None
            continue
        rec = {k: v for k, v in b.items() if k not in SOURCE_KEYS and k not in EXTRA_SOURCE_KEYS}
        rec["sources"] = _sources(b)
        out[name] = rec
    ms = []
    for m in c.get("milestones") or []:
        rec = {k: v for k, v in m.items() if k not in SOURCE_KEYS}
        if m.get("source_url"):
            rec["sources"] = [{k.replace("source_", ""): m.get(k) for k in SOURCE_KEYS}]
        ms.append(rec)
    out["milestones"] = ms if c.get("milestones") is not None else None
    out["notes"] = c.get("notes")
    return out


def _rate(r):
    if not r:
        return None
    p, per, pct = r.get("points"), r.get("per_rupees"), r.get("percent_back")
    if p is None and pct is None:
        return None
    up_to = bool(re.match(r"\s*(?:earn\s+)?up\s?to\b", r.get("text") or "", re.I))
    return {"points": p, "perRupees": per, "percentBack": pct, "upTo": up_to}


def display_record(c, client_card, errors):
    slug = c["slug"]
    notes = c.get("notes") or ""
    ev = _evidence_text(c)
    out = {"card": slug}

    fees = c.get("fees")
    if fees is None:
        out["fees"] = None
    elif fees["confidence"] == "unconfirmed":
        out["fees"] = {"tier": "unconfirmed", "joining": None, "annual": None, "waiver": None}
    else:
        tier = TIERS[fees["confidence"]]

        def fee(f):
            return None if f is None else {"amount": f["amount"], "plusGst": f.get("plus_gst")}
        waiver = None
        w = fees.get("waiver")
        if w:
            wt = tier
            if slug in WAIVER_TIER and _backed(slug, ev, WAIVER_TIER[slug]["backed_by"], errors, "WAIVER_TIER"):
                wt = WAIVER_TIER[slug]["tier"]
            text = None
            if w.get("spend") is None:
                if slug not in WAIVER_NOTE:
                    _err(errors, slug, "a waiver without a spend needs our wording in WAIVER_NOTE")
                elif _backed(slug, ev, WAIVER_NOTE[slug]["backed_by"], errors, "WAIVER_NOTE"):
                    text = WAIVER_NOTE[slug]["text"]
            waiver = {"spend": w.get("spend"), "text": text, "tier": wt}
        out["fees"] = {"tier": tier, "joining": fee(fees.get("joining")), "annual": fee(fees.get("annual")), "waiver": waiver}

    earn = c.get("earn")
    if earn is None:
        out["earn"] = None
    elif earn["confidence"] == "unconfirmed":
        out["earn"] = {"tier": "unconfirmed", "base": None, "accelerated": [], "excluded": [], "limits": None, "values": []}
    else:
        accelerated = []
        for i, a in enumerate(earn.get("accelerated") or []):
            r = _rate(a) or {"points": None, "perRupees": None, "percentBack": None,
                             "upTo": bool(re.match(r"\s*(?:earn\s+)?up\s?to\b", a.get("text") or "", re.I))}
            r["where"] = reader_text(a.get("where"), slug, f"earn.accelerated[{i}].where", errors)
            r["limit"] = reader_text(a.get("cap"), slug, f"earn.accelerated[{i}].cap", errors)
            if r["where"]:
                accelerated.append(r)
        values = []
        for i, r in enumerate(earn.get("redemption") or []):
            if r.get("rupees_per_point") is None:
                continue
            if (slug, f"earn.redemption[{i}]") in DISPLAY and DISPLAY[(slug, f"earn.redemption[{i}]")] is None:
                continue
            use = reader_text(r.get("use"), slug, f"earn.redemption[{i}].use", errors)
            up_to = bool(re.match(r"\s*up\s?to\b", r.get("text") or "", re.I))
            values.append({"use": use, "rupeesPerPoint": r["rupees_per_point"], "upTo": up_to})
        excluded = [t for t in (reader_text(x, slug, f"earn.excluded[{i}]", errors)
                                for i, x in enumerate(earn.get("excluded") or [])) if t]
        out["earn"] = {"tier": TIERS[earn["confidence"]], "base": _rate(earn.get("base")), "accelerated": accelerated,
                       "excluded": excluded, "limits": reader_text(earn.get("earn_caps"), slug, "earn.earn_caps", errors),
                       "values": values}

    block_tier = TIERS[(earn or fees or {}).get("confidence", "official")] if (earn or fees) else None
    milestones = []
    for i, m in enumerate(c.get("milestones") or []):
        kind = MILESTONE_PERIODS.get(m.get("period"), "other")
        tier = TIERS[m["confidence"]] if m.get("confidence") else block_tier
        if tier == "unconfirmed":
            continue
        reward = reader_text(m.get("reward"), slug, f"milestones[{i}].reward", errors)
        bonus = None
        mt = BONUS_RE.match(m.get("reward") or "")
        if mt and kind in ("year", "quarter", "month"):
            bonus = int(mt.group(1).replace(",", ""))
        spend = m.get("spend")
        fix = MILESTONE_MONTHLY_SPEND.get((slug, i))
        if fix and _backed(slug, m.get("reward"), fix["backed_by"], errors, "MILESTONE_MONTHLY_SPEND"):
            spend = fix["spend"]
        milestones.append({"spend": spend, "period": kind, "reward": reward, "bonusPoints": bonus, "tier": tier})
    out["milestones"] = milestones

    el = c.get("eligibility")
    if el is None or el["confidence"] == "unconfirmed":
        out["eligibility"] = None if el is None else {"tier": "unconfirmed", "inviteOnly": None, "age": None, "income": None, "note": None}
    else:
        inc = el.get("income") or {}
        age = el.get("age")
        income = {"salariedMonthly": inc.get("salaried_net_monthly"), "salariedAnnual": inc.get("salaried_net_annual"),
                  "selfEmployedItr": inc.get("self_employed_itr_annual"), "selfEmployedNet": inc.get("self_employed_net_annual")}
        out["eligibility"] = {
            "tier": TIERS[el["confidence"]], "inviteOnly": el.get("invite_only"),
            "age": None if not age else {"min": age.get("min"), "max": age.get("max"), "maxSelfEmployed": age.get("max_self_employed")},
            "income": income if any(v is not None for v in income.values()) else None,
            "note": ELIGIBILITY_NOTE.get(slug),
        }

    perks = c.get("perks")
    if perks is None or perks["confidence"] == "unconfirmed":
        out["perks"] = None if perks is None else {"tier": "unconfirmed", "loungeDomestic": None, "loungeInternational": None, "forexMarkup": None, "other": []}
    else:
        out["perks"] = {
            "tier": TIERS[perks["confidence"]],
            "loungeDomestic": reader_text(perks.get("lounge_domestic"), slug, "perks.lounge_domestic", errors),
            "loungeInternational": reader_text(perks.get("lounge_international"), slug, "perks.lounge_international", errors),
            "forexMarkup": perks.get("forex_markup_percent"),
            "other": [t for t in (reader_text(x, slug, f"perks.other[{i}]", errors) for i, x in enumerate(perks.get("other") or [])) if t][:4],
        }

    direct = None
    if slug in DIRECT_EARN and _backed(slug, (earn or {}).get("points_name"), DIRECT_EARN[slug]["backed_by"], errors, "DIRECT_EARN"):
        direct = DIRECT_EARN[slug]["programme"]
    out["direct"] = direct

    cautions = []
    if PAUSED_PHRASE in notes:
        cautions.append({"kind": "paused", "tier": "confirmed", "text": PAUSED_TEXT})
    for cau in CAUTIONS.get(slug, []):
        if _backed(slug, notes, cau["backed_by"], errors, "CAUTIONS"):
            cautions.append({"kind": cau["kind"], "tier": cau["tier"], "text": cau["text"]})
    out["cautions"] = cautions
    return out


def _slice(text, minimum=24):
    """The same sample scripts/evidence-tokens.mjs takes, so the build fails before the smoke test would."""
    if not isinstance(text, str):
        return None
    t = re.sub(r"\s+", " ", text).strip()
    if len(t) >= 40 + 32:
        return t[40:72]
    return t[:32] if len(t) >= minimum else None


def evidence_tokens(c):
    full = full_record(c)
    out = {_slice(full.get("notes"), 30)}
    blocks = [full.get(k) for k in ("fees", "earn", "eligibility", "perks")] + list(full.get("milestones") or [])
    for b in filter(None, blocks):
        for src in b.get("sources") or []:
            out.add(_slice(src.get("quote")))
    out.add(_slice(((full.get("fees") or {}).get("waiver") or {}).get("text"), 30))
    out.add(_slice(((full.get("eligibility") or {}).get("income") or {}).get("text"), 30))
    out.add(_slice((full.get("eligibility") or {}).get("other"), 30))
    for r in (full.get("earn") or {}).get("redemption") or []:
        out.add(_slice(r.get("text"), 30))
    return {t for t in out if t}


CLIENT_FACT_KEYS = {"card", "fees", "earn", "milestones", "eligibility", "perks", "direct", "cautions"}


def _strings(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from _strings(v)
    elif isinstance(x, list):
        for v in x:
            yield from _strings(v)


def load_facts(errors):
    facts = {}
    for path in sorted(glob.glob(os.path.join(FACTS_DIR, "*.json"))):
        with open(path, encoding="utf-8") as fh:
            d = json.load(fh)
        bank = d.get("bank_slug")
        if os.path.basename(path) != f"{bank}.json":
            errors.append(f"card facts {os.path.basename(path)}: bank_slug {bank!r} does not match the file name")
        for c in d.get("cards") or []:
            if c.get("slug") in facts:
                errors.append(f"card facts {c.get('slug')}: listed twice")
            facts[c.get("slug")] = (bank, d.get("checked_on"), c)
    return facts


CARD_FACTS_SCHEMA = 1


def write_card_facts(out_dir, facts):
    with open(os.path.join(out_dir, "card-facts.json"), "w", encoding="utf-8") as fh:
        json.dump(facts, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")


def add_card_facts(bank_outputs, client, client_banned, errors):
    """Validates the card facts, adds the full record to each bank file and returns the display file's content."""
    facts = load_facts(errors)
    known = {}
    for bank, d in bank_outputs.items():
        for c in d["cards"]:
            known[c["slug"]] = bank
    for slug, (bank, _, c) in facts.items():
        validate_card(c, known, errors)
        if slug in known and known[slug] != bank:
            _err(errors, slug, f"filed under {bank} but the card belongs to {known[slug]}")
    for slug in known:
        if slug not in facts:
            _err(errors, slug, "no card facts")
    for table, name in ((DIRECT_EARN, "DIRECT_EARN"), (WAIVER_TIER, "WAIVER_TIER"), (WAIVER_NOTE, "WAIVER_NOTE"),
                        (ELIGIBILITY_NOTE, "ELIGIBILITY_NOTE"), (CAUTIONS, "CAUTIONS")):
        for slug in table:
            if slug not in known:
                errors.append(f"card facts: {name} names unknown card {slug}")
    for (slug, _path) in DISPLAY:
        if slug not in known:
            errors.append(f"card facts: DISPLAY names unknown card {slug}")
    programmes = {p["slug"] for p in client["programmes"]}
    for slug, v in DIRECT_EARN.items():
        if v["programme"] not in programmes:
            errors.append(f"card facts: DIRECT_EARN programme {v['programme']} is not in the bundle")

    for bank, d in bank_outputs.items():
        d["card_facts"] = [full_record(facts[c["slug"]][2]) for c in d["cards"] if c["slug"] in facts]

    by_slug = {c["slug"]: c for c in client["cards"]}
    tokens = set().union(*(evidence_tokens(v[2]) for v in facts.values())) if facts else set()
    out = []
    for card in client["cards"]:
        if card["slug"] not in facts:
            continue
        rec = display_record(facts[card["slug"]][2], by_slug[card["slug"]], errors)
        if set(rec) != CLIENT_FACT_KEYS:
            _err(errors, card["slug"], f"display record keys {sorted(set(rec) ^ CLIENT_FACT_KEYS)}")
        for s in _strings(rec):
            if client_banned.search(s) or READER_BANNED.search(s):
                _err(errors, card["slug"], f"display text reads like evidence: {s!r}")
            for t in tokens:
                if t in s:
                    _err(errors, card["slug"], f"display text repeats the source's words ({t!r}), give it our own in DISPLAY: {s!r}")
        out.append(rec)
    return {"schema": CARD_FACTS_SCHEMA, "checkedOn": max(v[1] for v in facts.values()) if facts else None, "cards": out}
