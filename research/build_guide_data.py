#!/usr/bin/env python3
"""Build the PointsMax guide data set from the raw research evidence.

Reads  research/evidence/*.json  (evidence, never modified)
Writes src/data/guide/banks/<bank-slug>.json, src/data/guide/programs.json and
       src/data/guide/client.json (the slim bundle the browser gets: no evidence)
       and src/data/guide/client-keys.json (its card and programme slugs alone)

All judgement calls live in the tables in this file (programme aliases, card
display names and notes, per-row short-field rewrites, drops).  The script ends
with validation and exits non-zero on any failure.

Run from the repository root:  npm run data:build
(or directly:  python3 -I research/build_guide_data.py)
"""
import json
import os
import re
import sys
from fractions import Fraction

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
RESEARCH = os.path.join(HERE, "evidence")
OUT_DIR = os.path.join(REPO, "src", "data", "guide")
OUT_BANKS = os.path.join(OUT_DIR, "banks")

TIER_RANK = {"official": 0, "official_partial": 1, "reported": 2, "disputed": 3}
MAX_SHORT = 90

# ---------------------------------------------------------------------------
# 1. Canonical programme registry
# ---------------------------------------------------------------------------
# slug: (name, short_name, operator, kind, alliance, extra aliases seen in quotes/notes)
PROGRAMS = {
    "air-india-maharaja-club": ("Air India Maharaja Club", "Maharaja Club", "Air India", "airline", "Star Alliance",
                                ["Maharaja Club", "Flying Returns"]),
    "air-canada-aeroplan": ("Air Canada Aeroplan", "Aeroplan", "Air Canada", "airline", "Star Alliance", []),
    "flying-blue": ("Air France-KLM Flying Blue", "Flying Blue", "Air France-KLM", "airline", "SkyTeam",
                    ["Air France/KLM Flying Blue", "Air France - KLM Flying Blue"]),
    "british-airways-club": ("The British Airways Club", "BA Club (Avios)", "British Airways", "airline", "oneworld",
                             ["Executive Club", "British Airways Airways Club"]),
    "cathay-asia-miles": ("Cathay (Asia Miles)", "Asia Miles", "Cathay Pacific", "airline", "oneworld",
                          ["Cathay", "Asia Miles", "Cathay Asia Miles"]),
    "emirates-skywards": ("Emirates Skywards", "Skywards", "Emirates", "airline", None, ["SkyWards"]),
    "etihad-guest": ("Etihad Guest", "Etihad Guest", "Etihad Airways", "airline", None, []),
    "qatar-privilege-club": ("Qatar Airways Privilege Club", "Privilege Club (Avios)", "Qatar Airways", "airline",
                             "oneworld", ["Qatar Airlines Privilege Club", "Qatar Airlines", "Qatar Privilege Club"]),
    "united-mileageplus": ("United MileagePlus", "MileagePlus", "United Airlines", "airline", "Star Alliance",
                           ["United Airlines Mileage Plus"]),
    "singapore-krisflyer": ("Singapore Airlines KrisFlyer", "KrisFlyer", "Singapore Airlines", "airline",
                            "Star Alliance", ["Singapore KrisFlyer", "Kris Flyer"]),
    "virgin-atlantic-flying-club": ("Virgin Atlantic Flying Club", "Flying Club", "Virgin Atlantic", "airline",
                                    "SkyTeam", []),
    "air-arabia-airrewards": ("Air Arabia AirRewards", "AirRewards", "Air Arabia", "airline", None,
                              ["AirRewards", "AA Rewards"]),
    "airasia-rewards": ("AirAsia Rewards", "AirAsia Rewards", "AirAsia", "airline", None, ["AirAsia rewards"]),
    "ethiopian-shebamiles": ("Ethiopian Airlines ShebaMiles", "ShebaMiles", "Ethiopian Airlines", "airline",
                             "Star Alliance", ["ShebaMiles (Ethiopian Airlines)", "Sheba Miles"]),
    "jal-mileage-bank": ("JAL Mileage Bank", "JAL Mileage Bank", "Japan Airlines", "airline", "oneworld",
                         ["Japan Airlines"]),
    "saudia-alfursan": ("Saudia AlFursan", "AlFursan", "Saudia", "airline", "SkyTeam",
                        ["Alfursan (Saudia)", "Arabian AlFursan"]),
    "spicejet-spiceclub": ("SpiceJet SpiceClub", "SpiceClub", "SpiceJet", "airline", None, ["Spicejet"]),
    "thai-royal-orchid-plus": ("Thai Airways Royal Orchid Plus", "Royal Orchid Plus", "Thai Airways", "airline",
                               "Star Alliance", []),
    "turkish-miles-smiles": ("Turkish Airlines Miles&Smiles", "Miles&Smiles", "Turkish Airlines", "airline",
                             "Star Alliance", ["Miles & Smiles", "Turkish Miles"]),
    "qantas-frequent-flyer": ("Qantas Frequent Flyer", "Qantas Frequent Flyer", "Qantas", "airline", "oneworld",
                              ["Qantas Airways"]),
    "vietnam-lotusmiles": ("Vietnam Airlines Lotusmiles", "Lotusmiles", "Vietnam Airlines", "airline", "SkyTeam",
                           ["LotusSmiles", "LotusMiles"]),
    "avianca-lifemiles": ("Avianca LifeMiles", "LifeMiles", "Avianca", "airline", "Star Alliance",
                          ["Lifemiles", "Avianca Life Miles"]),
    "finnair-plus": ("Finnair Plus", "Finnair Plus (Avios)", "Finnair", "airline", "oneworld", []),
    "miles-and-more": ("Miles & More", "Miles & More", "Lufthansa Group", "airline", "Star Alliance", []),
    "indigo-bluchip": ("IndiGo BluChip", "BluChip", "IndiGo", "airline", None, []),
    "all-accor": ("ALL Accor", "ALL", "Accor", "hotel", None,
                  ["ALL-Accor Live Limitless", "All - The limitless hotel loyalty programme", "Accor - ALL",
                   "Accor Live Limitless Loyalty", "Accor ALL- Accor Live Limitless"]),
    "marriott-bonvoy": ("Marriott Bonvoy", "Bonvoy", "Marriott International", "hotel", None,
                        ["Marriot Marriot Bonvoy", "Marriot", "Marriott Bonvoy®"]),
    "hilton-honors": ("Hilton Honors", "Hilton Honors", "Hilton", "hotel", None, []),
    "ihg-one-rewards": ("IHG One Rewards", "IHG One", "IHG Hotels & Resorts", "hotel", None, ["IHG One"]),
    "wyndham-rewards": ("Wyndham Rewards", "Wyndham Rewards", "Wyndham Hotels & Resorts", "hotel", None, []),
    "radisson-rewards": ("Radisson Rewards", "Radisson Rewards", "Radisson Hotel Group", "hotel", None, []),
    "club-itc": ("Club ITC", "Club ITC", "ITC Hotels", "hotel", None, ["ITC Club (ITC Hotels)"]),
    "jumeirah-one": ("Jumeirah One", "Jumeirah One", "Jumeirah", "hotel", None, []),
    "shangri-la-circle": ("Shangri-La Circle", "Shangri-La Circle", "Shangri-La Group", "hotel", None,
                          ["Golden Circle (Shangri-La)"]),
    "orchid-rewards": ("Orchid Rewards", "Orchid Rewards", "The Orchid Hotels", "hotel", None, ["Orchid Hotels"]),
    "postcard-sunshine-club": ("The Postcard Sunshine Club", "Sunshine Club", "The Postcard Hotel", "hotel", None, []),
}

# raw `program` field spelling -> canonical slug.  None = not a real programme (placeholder row).
ALIASES = {
    "Air India Maharaja Club": "air-india-maharaja-club",
    "Air India": "air-india-maharaja-club",                 # Kotak Solitaire table names the airline only
    "Air India Flying Returns": "air-india-maharaja-club",  # old name, SBI document
    "Air Canada Aeroplan": "air-canada-aeroplan", "Aeroplan": "air-canada-aeroplan", "Air Canada": "air-canada-aeroplan",
    "Air France-KLM Flying Blue": "flying-blue", "Air France Flying Blue": "flying-blue", "Flying Blue": "flying-blue",
    "Air France": "flying-blue",
    "The British Airways Club": "british-airways-club", "British Airways The British Airways Club": "british-airways-club",
    "British Airways Executive Club": "british-airways-club", "British Airways Executive Club (Avios)": "british-airways-club",
    "British Airways Avios": "british-airways-club", "British Airways": "british-airways-club",
    "Cathay (Cathay Pacific)": "cathay-asia-miles", "Cathay Pacific Asia Miles": "cathay-asia-miles",
    "Cathay Pacific Cathay": "cathay-asia-miles", "Cathay Asia Miles": "cathay-asia-miles", "Cathay Pacific": "cathay-asia-miles",
    "Emirates Skywards": "emirates-skywards", "Emirates Emirates Skywards": "emirates-skywards",
    "Etihad Guest": "etihad-guest", "Etihad Airways": "etihad-guest",
    "Qatar Airways Privilege Club": "qatar-privilege-club", "Qatar Airways Privilege Club (Avios)": "qatar-privilege-club",
    "Qatar Avios": "qatar-privilege-club", "Qatar Airways": "qatar-privilege-club",
    "United MileagePlus": "united-mileageplus", "United Airlines MileagePlus": "united-mileageplus",
    "United Airlines": "united-mileageplus",
    "Singapore Airlines KrisFlyer": "singapore-krisflyer", "KrisFlyer": "singapore-krisflyer",
    "Virgin Atlantic Flying Club": "virgin-atlantic-flying-club",
    "Air Arabia AA Rewards": "air-arabia-airrewards",
    "airasia rewards": "airasia-rewards", "AirAsia Rewards": "airasia-rewards", "Air Asia AirAsia Rewards": "airasia-rewards",
    "Ethiopian Airlines ShebaMiles": "ethiopian-shebamiles",
    "Japan Airlines JAL Mileage Bank": "jal-mileage-bank",
    "Saudia AlFursan": "saudia-alfursan", "Saudia (Saudi Arabian Airlines) AlFursan": "saudia-alfursan",
    "SpiceJet SpiceClub": "spicejet-spiceclub", "Spice Jet SpiceClub": "spicejet-spiceclub", "SpiceClub": "spicejet-spiceclub",
    "Thai Airways Royal Orchid Plus": "thai-royal-orchid-plus", "Thai Royal Orchid Plus": "thai-royal-orchid-plus",
    "Turkish Airlines Miles&Smiles": "turkish-miles-smiles", "Turkish Miles&Smiles": "turkish-miles-smiles",
    "Qantas Frequent Flyer": "qantas-frequent-flyer", "Qantas Airways Qantas Frequent Flyer": "qantas-frequent-flyer",
    "Vietnam Airlines Lotusmiles": "vietnam-lotusmiles", "Lotusmiles": "vietnam-lotusmiles",
    "Avianca LifeMiles": "avianca-lifemiles",
    "Finnair Plus": "finnair-plus", "Finnair Plus (Avios)": "finnair-plus",
    "Lufthansa Group Miles & More": "miles-and-more",
    "IndiGo BluChip": "indigo-bluchip",
    "Accor Live Limitless (ALL)": "all-accor", "Accor ALL - Accor Live Limitless": "all-accor",
    "ALL - Accor Live Limitless": "all-accor", "ALL Accor": "all-accor", "Accor": "all-accor", "Accor ALL": "all-accor",
    "Accor Accor - ALL": "all-accor", "Accor Live Limitless": "all-accor",
    "Marriott Bonvoy": "marriott-bonvoy", "Marriott": "marriott-bonvoy",
    "Hilton Honors": "hilton-honors",
    "IHG One Rewards": "ihg-one-rewards", "IHG Hotels & Resorts IHG One Rewards": "ihg-one-rewards",
    "Wyndham Rewards": "wyndham-rewards", "Wyndham Hotels & Resorts Wyndham Rewards": "wyndham-rewards",
    "Radisson Rewards": "radisson-rewards", "Radisson Hotel Group Radisson Rewards": "radisson-rewards",
    "Club ITC": "club-itc", "ITC Hotels Club ITC": "club-itc",
    "Jumeirah One": "jumeirah-one", "Jumeirah Hotels & Resorts Jumeirah One": "jumeirah-one",
    "Shangri-La Circle": "shangri-la-circle", "Shangri-La Group Shangri-La Circle": "shangri-la-circle",
    "Orchid Rewards (The Orchid Hotels)": "orchid-rewards", "Orchid Hotels Orchid Rewards": "orchid-rewards",
    "The Postcard Sunshine Club": "postcard-sunshine-club",
    # placeholders: not programmes
    "SmartBuy miles-transfer partners (other than the three above; HDFC names none of them on any page reachable today)": None,
    "SmartBuy miles-transfer partners (HDFC names none of them on any page reachable today)": None,
    "SmartBuy miles-transfer partners (all 22, per PointsMath)": None,
    "NetBanking airmiles partners (not named)": None,
    "Airmiles partners (not named)": None,
}

# ---------------------------------------------------------------------------
# 2. Banks, cards, summaries
# ---------------------------------------------------------------------------
BANKS = {
    "axis": {"files": ["axis.json"], "source_name": "Axis Bank"},
    "kotak": {"files": ["kotak.json"], "source_name": "Kotak Mahindra Bank"},
    "sbi-card": {"files": ["sbi-card.json", "reported-sbi-card.json"], "source_name": "SBI Card"},
    "hdfc": {"files": ["hdfc.json", "reported-hdfc.json"], "source_name": "HDFC Bank"},
    "amex-india": {"files": ["amex-india.json", "reported-amex-india.json"], "source_name": "American Express India"},
    "icici": {"files": ["icici.json", "reported-icici.json"], "source_name": "ICICI Bank"},
}

SUMMARIES = {
    "axis": (
        "Axis cards transfer through the Travel EDGE portal to 27 airline and hotel programmes, at ratios that "
        "depend on the card. Each partner is in Group A or Group B, and each group has its own yearly cap per "
        "customer ID; transfers go only to your own linked account (after linking, wait 5 working days, except on "
        "Burgundy Private) and cannot be reversed. Atlas charges Rs 199 per transfer; no transfer fee is stated for "
        "other cards, and Marriott Bonvoy and Club ITC, named in older Axis documents, are not in today's partner table."
    ),
    "kotak": (
        "Kotak's Air, Air+, Air+ Prime and Solitaire cards earn Air Miles that you move to partners in the Kotak "
        "app (Kotak Unbox); each card has its own published ratio table. The minimum is 1,000 Air Miles (2,000 on "
        "Solitaire), and only Kotak Air has a yearly cap, 1,00,000 Air Miles per card account. Kotak publishes no "
        "transfer time or fee, and the in-app list may differ from the published tables."
    ),
    "sbi-card": (
        "SBI Card MILES, MILES PRIME and MILES ELITE convert Travel Credits to the airline and hotel programmes in "
        "one SBI table, in multiples of 2,000, within up to 21 days, and only to the primary cardholder's own "
        "account. SBI's table does not say which way its uneven ratios run; trackers read them as Travel Credits "
        "first (for example 2 Travel Credits for 1 mile). Air India SBI cards, no longer issued, convert to Maharaja "
        "Points by phone, and trackers report SBI Card AURUM transfers to Air India at 5:1."
    ),
    "hdfc": (
        "HDFC's top cards (Infinia, Diners Club Black, Regalia Gold, and reportedly BizPower) transfer through the "
        "SmartBuy portal, whose partner table is behind a cardholder login, so most ratios here come from trackers; "
        "HDFC's own pages give only ceilings (up to 1 airmile per point on Infinia and Diners Club Black, up to 0.5 on "
        "Regalia Gold) and SmartBuy caps (1,50,000 points a month on Infinia, shared with flights and hotels; 50,000 a "
        "month for miles on Regalia Gold). Other cards convert to KrisFlyer through HDFC's redemption form, with a "
        "Rs 99 + tax fee that is waived for Infinia, Diners Club Black and Biz Black. Whether BizBlack can use all "
        "SmartBuy partners is disputed: PointsMath (15 Aug 2026) says all 22 were enabled in 2026, mostly at 2:1, "
        "while CardExpert (16 Apr 2024) said BizBlack was not enabled on SmartBuy and transferred only through NetBanking."
    ),
    "amex-india": (
        "Amex India Membership Rewards points move to partners from the Amex website or app once you register your "
        "frequent-flyer or hotel number; Amex's own partner pages could not be read, so most ratios here come from "
        "trackers or from expired Amex offer terms. Since 15 Nov 2026 points are kept per card and cannot be "
        "combined, and trackers say ratios read before November may now differ by card; Air India Maharaja Club, "
        "added on about 8 Dec 2026, already has per-card ratios. Trackers report that Etihad Guest stopped being a "
        "partner on 1 Jul 2026 and that Emirates Skywards has been suspended since 28 May 2025."
    ),
    "icici": (
        "ICICI's own card pages mention no airline or hotel transfers and Air India's ICICI page could not be "
        "loaded, so everything here is reported by trackers: Emeralde Private Metal and Times Black convert to Air "
        "India Maharaja Club at 1:1. Live From A Lounge (6 Mar 2025) and PointsMath (2024-2025) also list 6 ICICI "
        "points = 1 Maharaja Point for other eligible ICICI cards, but Magnify (27 Jan 2026) says only the "
        "ultra-premium cards can transfer, so that rate is disputed."
    ),
}

# card slug -> (display name, points_name, notes).  Order here is the display order.
CARDS = {
    "axis": [
        ("axis-atlas", "Axis Atlas", "EDGE Miles", "Rs 199 fee for each transfer (card page)."),
        ("axis-magnus", "Axis Magnus", "EDGE Reward Points", "Shares its ratio column with Axis Reserve."),
        ("axis-magnus-for-burgundy", "Axis Magnus for Burgundy", "EDGE Reward Points",
         "No separate card page; described on the Axis Magnus page."),
        ("axis-reserve", "Axis Reserve", "EDGE Reward Points", ""),
        ("axis-burgundy-private", "Axis Burgundy Private The One Metal", "EDGE Reward Points",
         "Partner-ID linking waits do not apply to this card."),
        ("axis-olympus", "Axis Olympus", "EDGE Miles",
         "No card web page found; the link is the card's terms PDF, which gives a 500 EDGE Miles minimum."),
        ("axis-horizon", "Axis Horizon", "EDGE Miles", ""),
        ("axis-select", "Axis Select", "EDGE Reward Points",
         "Card fee table lists a Rs 99 reward redemption fee; not stated to apply to transfers."),
        ("axis-privilege", "Axis Privilege", "EDGE Reward Points",
         "Card fee table lists a reward redemption fee without an amount; not stated to apply to transfers."),
        ("axis-rewards", "Axis Rewards", "EDGE Reward Points", "Card fee table says the reward redemption fee is waived."),
        ("axis-indianoil-premium", "IndianOil Axis Bank Premium", "EDGE Miles",
         "Card fee table says reward redemption fee nil; not stated to cover transfers."),
        ("axis-other-eligible-cards", "Other eligible Axis cards", "EDGE Reward Points",
         "Axis's column for 'All Eligible Debit/Other Credit Cards', e.g. My Zone, Neo, Aura, Buzz and many debit "
         "cards; the link is Axis's list of eligible cards."),
    ],
    "kotak": [
        ("kotak-air", "Kotak Air", "Air Miles", "Air Miles expire 3 years after they are earned."),
        ("kotak-air-plus", "Kotak Air+", "Air Miles",
         "Kotak's ratio document for this card does not list Air India, but other sources say it transfers there; "
         "see the Air India row."),
        ("kotak-air-plus-prime", "Kotak Air+ Prime", "Air Miles", ""),
        ("kotak-solitaire", "Kotak Solitaire", "Air Miles",
         "Invite only. Etihad Airways was named in a Jul-Sep 2026 bonus campaign for this card but is not in its "
         "ratio table."),
    ],
    "sbi-card": [
        ("sbi-card-miles", "SBI Card MILES", "Travel Credits",
         "SBI's page: redeem Travel Credits for air miles or hotel points at 1 Travel Credit = Rs 1."),
        ("sbi-card-miles-prime", "SBI Card MILES PRIME", "Travel Credits", ""),
        ("sbi-card-miles-elite", "SBI Card MILES ELITE", "Travel Credits", ""),
        ("sbi-air-india-signature", "Air India SBI Signature", "Reward Points",
         "No longer issued (since 10 Oct 2024). SBI's FAQ: convert to Maharaja Points by calling SBI Card, at least "
         "5,000 points in multiples of 5,000, done within 7 working days; converted points last 12 months. SBI "
         "does not state the ratio, so there is no transfer row."),
        ("sbi-air-india-platinum", "Air India SBI Platinum", "Reward Points",
         "No longer issued (since 10 Oct 2024). Same phone conversion to Maharaja Points as the Signature card; "
         "SBI does not state the ratio, so there is no transfer row."),
        ("sbi-card-aurum", "SBI Card AURUM", "Reward Points",
         "Not covered by the SBI pages read; only trackers report its transfer."),
    ],
    "hdfc": [
        ("hdfc-infinia", "HDFC Infinia / Infinia Metal Edition", "Reward Points",
         "Card page: up to 1 airmile per point. SmartBuy flights, hotels and airmiles are capped together at "
         "1,50,000 points a month. The full partner list is behind the SmartBuy login."),
        ("hdfc-diners-club-black", "HDFC Diners Club Black", "Reward Points",
         "Card page: up to 1 airmile per point. No airmiles cap found on HDFC pages."),
        ("hdfc-diners-club-black-metal", "HDFC Diners Club Black Metal Edition", "Reward Points",
         "Card page: up to 1 airmile per point. Trackers name the Metal card only for Air India and Marriott; it "
         "probably shares Diners Club Black's partners, but no source says so."),
        ("hdfc-regalia-gold", "HDFC Regalia Gold", "Reward Points",
         "Card page: up to 0.5 airmiles per point. SmartBuy miles transfers are capped at 50,000 points a month."),
        ("hdfc-bizpower", "HDFC BizPower", "Reward Points",
         "Partners reported from a reader's screenshot (Jul 2026); not on any HDFC page read."),
        ("hdfc-bizblack", "HDFC BizBlack / BizBlack Metal", "Reward Points",
         "HDFC waives its redemption fee for Biz Black. Whether all SmartBuy partners are open to it is disputed "
         "(see bank summary)."),
        ("hdfc-regalia", "HDFC Regalia", "Reward Points", "Card page: up to 0.5 airmiles per point."),
        ("hdfc-doctors-regalia", "HDFC Doctor's Regalia", "Reward Points",
         "The ratio comes only from HDFC's redemption form."),
        ("hdfc-diners-premium", "HDFC Diners Club Premium", "Reward Points",
         "Card page: 0.50 air mile per point on Jet Airways, Air India and Singapore Airlines; the Jet Airways "
         "mention is out of date."),
        ("hdfc-diners-clubmiles", "HDFC Diners Club Miles", "Reward Points",
         "Not open to new applicants. Card page: 1.0 airmile per point."),
        ("hdfc-diners-rewardz", "HDFC Diners Club Rewardz", "Reward Points",
         "Card page: 0.30 AirMile per point, naming Jet Airways (JPMiles), which is no longer a partner, and KrisFlyer."),
        ("hdfc-regalia-first", "HDFC Regalia First", "Reward Points", "Card page: up to 0.3 airmiles per point."),
        ("hdfc-millennia", "HDFC Millennia", "CashPoints / Reward Points", "Card page values airmiles at 0.30 per point."),
        ("hdfc-superia", "HDFC Superia", "Reward Points",
         "Card page (0.7 AirMiles per point) and HDFC's redemption form (667 points = 100 AirMiles) disagree."),
        ("hdfc-all-miles", "HDFC All Miles", "Reward Points", "Not open to new applicants."),
        ("hdfc-moneyback", "HDFC MoneyBack", "Reward Points", "The ratio comes only from HDFC's redemption form."),
        ("hdfc-solitaire", "HDFC Solitaire", "Reward Points", "The ratio comes only from HDFC's redemption form."),
        ("hdfc-titanium-edge", "HDFC Titanium Edge", "Reward Points", "The ratio comes only from HDFC's redemption form."),
        ("hdfc-platinum-edge", "HDFC Platinum Edge", "Reward Points", "The ratio comes only from HDFC's redemption form."),
        ("hdfc-diners-privilege", "HDFC Diners Club Privilege", "Reward Points",
         "HDFC's card page lists no airmiles option; one tracker reports KrisFlyer for cards issued before 15 Jun 2023."),
        ("hdfc-regalia-activ", "HDFC Regalia Activ", "Reward Points",
         "Card page: airmiles through NetBanking at 1 point = 0.5 airmile, but no partner is named, so there is no "
         "transfer row."),
        ("hdfc-shoppers-stop-black", "Shoppers Stop Black HDFC Bank", "Reward Points",
         "Card page: airmiles worth up to 0.5 per point, but no partner is named, so there is no transfer row."),
        ("hdfc-marriott-bonvoy", "Marriott Bonvoy HDFC Bank", "Marriott Bonvoy Points",
         "Earns Marriott Bonvoy points directly; they move to your Bonvoy account automatically after each billing "
         "cycle (allow up to 12 weeks). Not a points transfer."),
        ("hdfc-tata-neu-infinity", "Tata Neu Infinity HDFC Bank", "NeuCoins",
         "Earns NeuCoins; no HDFC page offers converting them to airline miles or hotel points."),
        ("hdfc-tata-neu-plus", "Tata Neu Plus HDFC Bank", "NeuCoins",
         "Earns NeuCoins; no HDFC page offers converting them to airline miles or hotel points."),
    ],
    "amex-india": [
        ("amex-india-platinum-charge", "American Express Platinum Card", "Membership Rewards points", ""),
        ("amex-india-platinum-reserve", "American Express Platinum Reserve", "Membership Rewards points", ""),
        ("amex-india-gold-charge", "American Express Gold Card", "Membership Rewards points", ""),
        ("amex-india-membership-rewards-credit-card", "American Express Membership Rewards Credit Card",
         "Membership Rewards points", ""),
        ("amex-india-platinum-travel", "American Express Platinum Travel", "Membership Rewards points", ""),
        ("amex-india-smartearn", "American Express SmartEarn", "Membership Rewards points", ""),
        ("amex-india-centurion", "American Express Centurion", "Membership Rewards points", "Invitation only."),
    ],
    "icici": [
        ("icici-emeralde-private-metal", "ICICI Emeralde Private Metal", "Reward Points",
         "ICICI's card page lists only catalogue, voucher and product redemptions."),
        ("icici-times-black", "Times Black ICICI Bank", "Reward Points",
         "ICICI's card page and terms list only voucher, product and statement redemptions."),
    ],
}

# ---------------------------------------------------------------------------
# 3. Deliberate drops: (file, row index) -> reason
# ---------------------------------------------------------------------------
DROPS = {
    ("hdfc.json", 3): "Placeholder programme (SmartBuy partners, none named); the 'up to 1 airmile' ceiling and the 1,50,000/month cap moved to the Infinia card notes and bank summary.",
    ("hdfc.json", 5): "Placeholder programme (SmartBuy partners, none named); the 'up to 1.0 airmile' ceiling moved to Diners Club Black / Black Metal card notes.",
    ("hdfc.json", 6): "Placeholder programme (SmartBuy partners, none named); 'up to 0.5' ceiling and 50,000/month cap moved to Regalia Gold card notes and bank summary.",
    ("hdfc.json", 13): "Placeholder programme (NetBanking partners, not named); kept Regalia Activ as a card with a note.",
    ("hdfc.json", 14): "Placeholder programme (partners not named); kept Shoppers Stop Black as a card with a note.",
    ("hdfc.json", 15): "Not a transfer: the Marriott Bonvoy co-brand card earns Bonvoy points natively; kept the card with a note.",
    ("reported-hdfc.json", 68): "Disputed placeholder (all 22 SmartBuy partners for BizBlack, no per-partner ratios); became a sentence in the HDFC summary.",
    ("sbi-card.json", 24): "Air India SBI Signature/Platinum to Maharaja Club: official FAQ gives minimum, multiples and timing but no ratio; moved into the two card notes.",
    ("amex-india.json", 2): "Unverified (search-tool summary only, no quote); superseded by the reported Air India rows (Live From A Lounge and CardInsider, 8 Dec 2026).",
    ("icici.json", 0): "Unverified (search-tool summary only, no quote); superseded by the reported rows with the same 1:1 ratio.",
    ("reported-icici.json", 2): "Disputed row with no identifiable card ('other eligible' ICICI cards, 6:1); became a sentence in the ICICI summary.",
}

# Same-tier tie-breaks: lower number wins.  Amex 2025 offer PDF beats the 2023 one.
PRIORITY = {("amex-india.json", 0): 0, ("amex-india.json", 1): 1}

# Confidence overrides (file, idx) -> new confidence, with reason recorded in the notes
CONFIDENCE_OVERRIDE = {
    ("sbi-card.json", 20): "disputed",  # Orchid Rewards '1B:1'
}
# What a reader is told about each override (shown in the row's notes).
CONFIDENCE_REASON = {
    ("sbi-card.json", 20): "Shown as Sources disagree because SBI's printed ratio cannot be read.",
}

# ---------------------------------------------------------------------------
# 4. Per-row curation (short fields, conditions, details)
# ---------------------------------------------------------------------------
INR = "Rs"


def clean(s):
    if s is None:
        return None
    s = re.sub(r"\s+", " ", str(s)).strip()
    return s or None


def axis_curate(row, card, idx):
    cap_raw = row["cap"]
    m = re.match(r"Group (A|B) cap: ([\d,]+) (EDGE REWARD Points|EDGE Miles) per customer ID per calendar year", cap_raw)
    group, amount, unit = m.group(1), m.group(2), m.group(3)
    unit_disp = "EDGE Reward Points" if unit == "EDGE REWARD Points" else "EDGE Miles"
    program = row["program"]
    cap = f"{amount} {unit_disp} a year (Group {group})"
    mn = "300 EDGE Reward Points" if row["min_transfer"].startswith("300 EDGE REWARD") else "500 EDGE Miles"
    if "Miles & More" in program:
        mn += "; at least 3,000 Miles & More miles per transfer"
        cap += "; Miles & More max 2,00,000 miles a year"
    fee = "Rs 199 per transfer" if card == "axis-atlas" else None
    t = re.match(r"Upto ([\d-]+) working days?", row["transfer_time"])
    n = t.group(1)
    ttime = f"Up to {n} working day" + ("" if n == "1" else "s")
    cond = [f"Group {group} partner."]
    if program.startswith("Accor"):
        cond.append("Your ALL membership number changes when your tier changes; re-link the new one.")
    return dict(min_transfer=mn, cap=cap, fee=fee, transfer_time=ttime, conditions=" ".join(cond))


KOTAK_MIN = {"kotak-air": "1,000 Air Miles", "kotak-air-plus": "1,000 Air Miles",
             "kotak-air-plus-prime": "1,000 Air Miles per transfer", "kotak-solitaire": "2,000 Air Miles"}
KOTAK_CAP = {"kotak-air": "1,00,000 Air Miles a calendar year per card account", "kotak-air-plus": "No maximum",
             "kotak-air-plus-prime": "No maximum", "kotak-solitaire": "No maximum"}


def kotak_curate(row, card, idx):
    cond = "Kotak's table names only the airline or hotel group, not the programme." if card == "kotak-air-plus" else None
    return dict(min_transfer=KOTAK_MIN[card], cap=KOTAK_CAP[card], fee=None, transfer_time=None, conditions=cond)


SBI_PRIMARY = "Only the primary cardholder can transfer, to their own account; transfers are final."


def sbi_curate(row, card, idx):
    d = dict(min_transfer="2,000 Travel Credits, in multiples of 2,000", cap="No maximum", fee=None,
             transfer_time="Up to 21 days")
    if row["program"] == "Air India Flying Returns":
        d["conditions"] = ("SBI's table still uses Air India's old programme name, Flying Returns. " + SBI_PRIMARY)
    elif row["program"].startswith("Orchid"):
        d["conditions"] = ("SBI's table (undated, read 10 Dec 2026) prints this ratio as '1B:1', which is unclear; "
                           "Magnify (1 Apr 2026) and PointsMath (29 Nov 2025) list 1:1.")
    elif row["program"].startswith("Shangri-La"):
        d["conditions"] = ("SBI's table gives 6:1 but not which way; PointsMath's value figures only work as 6 Travel "
                           "Credits for 1 Shangri-La point.")
    elif row["confidence"] == "official_partial":
        d["conditions"] = ("SBI's table gives 2:1 but not which way; Magnify, PointsMath and CardInsider read it as "
                           "2 Travel Credits for 1 partner point.")
    else:
        d["conditions"] = SBI_PRIMARY
    return d


def sbi_reported_curate(row, card, idx):
    # Only the AURUM row survives on its own; the rest are absorbed into official_partial rows.
    return dict(min_transfer="500 points", cap=None, fee=None, transfer_time=None, conditions=None)


HDFC_FORM_COND = "Through HDFC's redemption form, whose airmiles section names only KrisFlyer; cannot be cancelled."
HDFC_FORM_TIME = "5-7 working days for the airline to confirm"
HDFC_FORM_FEE = "Rs 99 + taxes per redemption"
HDFC_NO_FEE = "None for this card"
INFINIA_CAP = "1,50,000 points a month, shared with SmartBuy flights and hotels"
RG_CAP = "50,000 points a month on SmartBuy miles transfers"


def hdfc_curate(row, card, idx):
    if idx in (0, 1, 2):
        return dict(min_transfer=None, cap=INFINIA_CAP, fee=HDFC_NO_FEE, transfer_time=None,
                    conditions="HDFC's terms set this ratio from 15 Jan 2024.")
    if idx == 4:
        fee = HDFC_NO_FEE if card in ("hdfc-infinia", "hdfc-diners-club-black") else HDFC_FORM_FEE
        cond = HDFC_FORM_COND
        if card in ("hdfc-infinia", "hdfc-diners-club-black"):
            cond += " Trackers report the same 1:1 on SmartBuy."
        return dict(min_transfer=None, cap=None, fee=fee, transfer_time=HDFC_FORM_TIME, conditions=cond)
    if idx == 8:
        return dict(min_transfer=None, cap=None, fee=HDFC_FORM_FEE, transfer_time=None,
                    conditions="HDFC's card page names Air India in old text that still lists Jet Airways; no other "
                               "source confirms it.")
    if idx == 9:
        return dict(min_transfer=None, cap=None, fee=HDFC_FORM_FEE, transfer_time=HDFC_FORM_TIME,
                    conditions=HDFC_FORM_COND + " The card pages say 0.30 miles per point instead.")
    if idx == 10:
        cond = HDFC_FORM_COND
        if card == "hdfc-superia":
            cond += " The Superia page says 1 point = 0.7 AirMiles, which conflicts; check with HDFC."
        return dict(min_transfer=None, cap=None, fee=HDFC_FORM_FEE, transfer_time=HDFC_FORM_TIME, conditions=cond)
    if idx in (7, 11, 12):
        return dict(min_transfer=None, cap=None, fee=HDFC_FORM_FEE, transfer_time=HDFC_FORM_TIME,
                    conditions=HDFC_FORM_COND)
    raise KeyError(idx)


HDFC_REP_TIME = {0: "A few hours to about 4 days, per trackers", 6: "Within 24 hours", 7: "Within 24 hours",
                 28: "Within 24 hours", 29: "Within 24 hours", 30: "2-3 days", 31: "2-3 days",
                 34: "48-96 working hours", 35: "48-96 working hours", 36: "Within 24 hours", 37: "Within 24 hours"}
HDFC_REP_MIN = {0: "100 or 200 points; trackers disagree", 1: "100 or 300 points; trackers disagree"}
HDFC_CARD_CAP = {"hdfc-infinia": INFINIA_CAP, "hdfc-regalia-gold": RG_CAP}


def hdfc_reported_curate(row, card, idx):
    d = dict(min_transfer=HDFC_REP_MIN.get(idx), cap=HDFC_CARD_CAP.get(card), fee=None,
             transfer_time=HDFC_REP_TIME.get(idx), conditions=None)
    if 44 <= idx <= 65:
        d["conditions"] = "Reported by one tracker from a reader's screenshot (Jul 2026); not on HDFC's pages."
    elif idx == 66:
        d["conditions"] = "Only for cards issued before 15 Jun 2023; reported by one tracker."
    elif idx == 67:
        d["conditions"] = "The only source with a ratio is from Sep 2025; a 2026 post confirms the transfer exists."
    elif "Only one source (PointsMath)" in row["conditions"]:
        d["conditions"] = "Only one tracker (PointsMath) reports this ratio."
    return d


AMEX_PRE_NOV = ("Reported before Amex began keeping points per card on 15 Nov 2026, so the ratio may now differ by card.")


def amex_curate(row, card, idx):
    if idx == 0:
        return dict(min_transfer="100 points, in multiples of 100", cap="900,000 points per transaction",
                    fee=None, transfer_time="Immediate, but can take up to 7 days",
                    conditions="Taken from an expired Amex offer (17 Feb-16 Apr 2025); trackers reported 1:1 in Aug "
                               "2026. Ratios set before 15 Nov 2026 may now differ by card.")
    if idx == 1:
        return dict(min_transfer="100 points, in multiples of 100",
                    cap="900,000 points per transaction or calendar year", fee=None,
                    transfer_time="Normally immediate; allow up to 48 hours",
                    conditions="Taken from an expired Amex offer (16 Nov-15 Dec 2023); trackers reported 1:1 in Aug "
                               "2026. Ratios set before 15 Nov 2026 may now differ by card.")
    raise KeyError(idx)


def amex_reported_curate(row, card, idx):
    if idx in (0, 1):
        return dict(min_transfer="900 points, in multiples of 900",
                    cap="900,000 points per transaction or calendar year", fee=None,
                    transfer_time="Usually instant; up to 48 hours, at most 7 days",
                    conditions="Added about 8 Dec 2026 with per-card ratios; Air India's own page could not be read.")
    if idx == 2:
        return dict(min_transfer="1,000 points", cap=None, fee=None, transfer_time="Normally immediate; up to 7 days",
                    conditions="Improved on 18 Aug 2026; trackers disagree whether that is permanent. " + AMEX_PRE_NOV)
    if idx == 3:
        return dict(min_transfer="800 points, in multiples of 400", cap=None, fee=None,
                    transfer_time="Normally immediate; up to 48 hours, at most 7 days",
                    conditions="Improved on 18 Aug 2026; trackers disagree whether that is permanent. " + AMEX_PRE_NOV)
    if idx in (4, 5, 6, 7, 8):
        return dict(min_transfer=None, cap=None, fee=None, transfer_time=None, conditions=AMEX_PRE_NOV)
    raise KeyError(idx)


def icici_reported_curate(row, card, idx):
    if idx == 0:
        cond = "ICICI's own pages do not mention this transfer, and Air India's ICICI page could not be loaded."
    else:
        cond = ("Fewer trackers name Times Black than Emeralde Private Metal; ICICI's own pages do not mention "
                "this transfer.")
    return dict(min_transfer=None, cap=None, fee=None, transfer_time=None, conditions=cond)


CURATORS = {
    "axis.json": axis_curate, "kotak.json": kotak_curate, "sbi-card.json": sbi_curate,
    "reported-sbi-card.json": sbi_reported_curate, "hdfc.json": hdfc_curate,
    "reported-hdfc.json": hdfc_reported_curate, "amex-india.json": amex_curate,
    "reported-amex-india.json": amex_reported_curate, "reported-icici.json": icici_reported_curate,
}

# ---------------------------------------------------------------------------
# 4b. Caps in structured form
# ---------------------------------------------------------------------------
# The short `cap` text above is what a reader sees. Worked examples need the same
# cap as numbers: how much, counted in what, over what period, and whether other
# partners (or other uses) draw on the same allowance. Each rule below turns one
# exact phrasing into that form. A cap with a digit in it that no rule matches
# fails the build, so a new phrasing can never be shown as "no cap" by accident.
#
# term = {amount, unit, counts, period, per, shared, shared_with, group}
#   counts:  "card_points" (the amount is the card's own points) or
#            "programme_units" (the amount is the partner's miles or points)
#   period:  "year" | "month" | "transaction" | "transaction_or_year"
#            ("transaction_or_year": the source says "per transaction or calendar year"
#            without saying which; worked examples treat it as a yearly limit)
#   shared:  True when the same allowance covers other partners or other uses

CAP_NONE = {"No maximum"}


def _amount(s):
    return int(s.replace(",", ""))


def _axis_group_cap(m):
    g = m.group("group")
    return {"amount": _amount(m.group("amount")), "unit": m.group("unit"), "counts": "card_points",
            "period": "year", "per": "customer ID, calendar year", "shared": True,
            "shared_with": f"all Group {g} partners", "group": g}


def _mm_cap(m):
    return {"amount": _amount(m.group("amount")), "unit": "miles", "counts": "programme_units",
            "period": "year", "per": None, "shared": False, "shared_with": None, "group": None}


def _kotak_cap(m):
    return {"amount": _amount(m.group("amount")), "unit": "Air Miles", "counts": "card_points",
            "period": "year", "per": "card account, calendar year", "shared": True,
            "shared_with": "all partners on the card account", "group": None}


def _infinia_cap(m):
    return {"amount": _amount(m.group("amount")), "unit": "points", "counts": "card_points",
            "period": "month", "per": None, "shared": True,
            "shared_with": "all SmartBuy airline and hotel partners, and SmartBuy flight and hotel bookings",
            "group": None}


def _rg_cap(m):
    return {"amount": _amount(m.group("amount")), "unit": "points", "counts": "card_points",
            "period": "month", "per": None, "shared": True,
            "shared_with": "all SmartBuy airline and hotel partners", "group": None}


def _per_txn_cap(period):
    def f(m):
        return {"amount": _amount(m.group("amount")), "unit": "points", "counts": "card_points",
                "period": period, "per": None, "shared": False, "shared_with": None, "group": None}
    return f


NUM = r"(?P<amount>\d{1,3}(?:,\d{2,3})*)"
CAP_RULES = [
    (re.compile(NUM + r" (?P<unit>EDGE Miles|EDGE Reward Points) a year \(Group (?P<group>[AB])\)"), _axis_group_cap),
    (re.compile(r"Miles & More max " + NUM + r" miles a year"), _mm_cap),
    (re.compile(NUM + r" Air Miles a calendar year per card account"), _kotak_cap),
    (re.compile(NUM + r" points a month, shared with SmartBuy flights and hotels"), _infinia_cap),
    (re.compile(NUM + r" points a month on SmartBuy miles transfers"), _rg_cap),
    (re.compile(NUM + r" points per transaction or calendar year"), _per_txn_cap("transaction_or_year")),
    (re.compile(NUM + r" points per transaction"), _per_txn_cap("transaction")),
]


def parse_cap(text):
    """Cap text -> (terms, error). terms is None when no cap is stated, [] for 'No maximum'."""
    if text is None:
        return None, None
    if text in CAP_NONE:
        return [], None
    terms = []
    for seg in text.split("; "):
        for rx, fn in CAP_RULES:
            m = rx.fullmatch(seg)
            if m:
                terms.append(fn(m))
                break
        else:
            if re.search(r"\d", seg):
                return None, f"cap text {text!r}: segment {seg!r} has a number but no rule parses it"
            return None, None
    return terms, None


def add_cap_terms(bank_outputs, errors):
    """Adds `cap_terms` to every row (and to announced changes) from the cap text."""
    for bank, data in bank_outputs.items():
        for i, r in enumerate(data["transfers"]):
            terms, err = parse_cap(r.get("cap"))
            if err:
                errors.append(f"{bank} row {i} ({r['program_slug']}): {err}")
            r["cap_terms"] = terms
            u = r.get("upcoming")
            if u is not None:
                if u.get("cap"):
                    uterms, err = parse_cap(u["cap"])
                    if err:
                        errors.append(f"{bank} row {i} upcoming: {err}")
                    u["cap_terms"] = uterms
                else:
                    # The notice keeps today's caps (checked in add_announced_changes).
                    u["cap_terms"] = terms


# ---------------------------------------------------------------------------
# Minimum transfers as numbers
# ---------------------------------------------------------------------------
# Every row's `min_transfer` text also gets a structured `min_terms`, read by the
# calculation engine: the fewest card points one transfer may move, the step the
# bank moves them in ("in multiples of 2,000"), and the fewest programme units the
# programme accepts per transfer (Miles & More). Where trackers disagree on the
# minimum, the higher figure is kept and `uncertain` is set, so a computed transfer
# never goes below a minimum someone reports. A minimum with a digit that no rule
# parses fails the build.
#
# min_terms = {points, multiple_of, programme_units, uncertain} or None

MIN_UNITS = r"(?:EDGE Miles|EDGE Reward Points|Air Miles|Travel Credits|points)"
MIN_RULES = [
    # "900 points, in multiples of 900", "2,000 Travel Credits, in multiples of 2,000"
    (re.compile(NUM + r" " + MIN_UNITS + r", in multiples of (?P<step>\d{1,3}(?:,\d{2,3})*)"),
     lambda m: {"points": _amount(m.group("amount")), "multiple_of": _amount(m.group("step"))}),
    # "500 EDGE Miles", "1,000 Air Miles per transfer", "500 points"
    (re.compile(NUM + r" " + MIN_UNITS + r"(?: per transfer)?"),
     lambda m: {"points": _amount(m.group("amount"))}),
    # "at least 3,000 Miles & More miles per transfer"
    (re.compile(r"at least " + NUM + r" Miles & More miles per transfer"),
     lambda m: {"programme_units": _amount(m.group("amount"))}),
    # "100 or 200 points; trackers disagree": keep the higher figure
    (re.compile(r"(?P<low>\d{1,3}(?:,\d{2,3})*) or " + NUM + r" points"),
     lambda m: {"points": max(_amount(m.group("low")), _amount(m.group("amount"))), "uncertain": True}),
]
MIN_IGNORED_SEGMENTS = {"trackers disagree"}


def parse_min(value):
    """min_transfer -> (min_terms, error). None when no minimum is stated."""
    if value is None:
        return None, None
    if isinstance(value, (int, float)):
        return {"points": int(value), "multiple_of": None, "programme_units": None, "uncertain": False}, None
    out = {"points": None, "multiple_of": None, "programme_units": None, "uncertain": False}
    for seg in value.split("; "):
        if seg in MIN_IGNORED_SEGMENTS:
            continue
        for rx, fn in MIN_RULES:
            m = rx.fullmatch(seg)
            if m:
                for k, v in fn(m).items():
                    if k != "uncertain" and out[k] is not None:
                        return None, f"min_transfer {value!r}: {k} given twice"
                    out[k] = v
                break
        else:
            if re.search(r"\d", seg):
                return None, f"min_transfer {value!r}: segment {seg!r} has a number but no rule parses it"
    if out["points"] is None and out["programme_units"] is None:
        return None, None
    if out["multiple_of"] is not None and out["points"] % out["multiple_of"] != 0:
        return None, f"min_transfer {value!r}: minimum is not a multiple of its step"
    return out, None


# ---------------------------------------------------------------------------
# The client bundle: what the browser may see
# ---------------------------------------------------------------------------
# src/data/guide/client.json is the only data the interface reads. It carries
# answers, never evidence: no quotes, URLs, source or tracker names, research
# details, conditions, card notes or bank summaries. Tiers are folded into what
# the interface shows:
#   official (not stale)                        -> "confirmed"  (no marker)
#   official_partial, reported, stale official  -> "reported"   (quiet marker)
#   disputed, or no stated rate                 -> "unconfirmed" (no numbers)
# The calculation engine (src/lib/guide/calc/) works on this file alone.

CLIENT_FILE = os.path.join(OUT_DIR, "client.json")
# Just the card and programme slugs, so code that only checks a saved wallet
# (the wallet store on every page with "Add to wallet") need not load the bundle.
CLIENT_KEYS_FILE = os.path.join(OUT_DIR, "client-keys.json")
SITE_FILE = os.path.join(OUT_DIR, "site.json")
CLIENT_SCHEMA = 1
CLIENT_ROUTE_KEYS = {"id", "bank", "cards", "programme", "kind", "tier", "ratio", "offer", "group", "caps",
                     "min", "fee", "time", "change"}
# Words that must never reach the client bundle's free text (fee, time, notices).
CLIENT_BANNED = re.compile(r"https?://|PointsMath|CardInsider|Live From A Lounge|Magnify|CardExpert|Book1A|"
                           r"PickMyCard|CardExpress|\btrackers?\b|\bsources?\b|\bevidence\b|\bquoted?\b", re.I)


def client_tier(r):
    if r["confidence"] == "disputed" or not r.get("ratio_points") or not r.get("ratio_miles"):
        return "unconfirmed"
    if r["confidence"] == "official" and not r.get("stale"):
        return "confirmed"
    return "reported"


def _client_caps(terms):
    if terms is None:
        return None
    return [{"amount": t["amount"], "unit": t["unit"], "counts": t["counts"], "period": t["period"],
             "per": t["per"], "shared": t["shared"], "sharedWith": t["shared_with"], "group": t["group"]}
            for t in terms]


def _client_min(m):
    if m is None:
        return None
    return {"points": m["points"], "multipleOf": m["multiple_of"], "programmeUnits": m["programme_units"],
            "uncertain": m["uncertain"]}


def _client_text(s):
    if s is None:
        return None
    s = re.sub(r",? per trackers$", "", s)
    return s


def _by_order(items, key, order):
    rank = {s: i for i, s in enumerate(order or [])}
    return [x for _, _, x in sorted(((rank.get(key(x), float("inf")), i, x) for i, x in enumerate(items)),
                                    key=lambda t: (t[0], t[1]))]


# Whether a card can be applied for, as a structured flag, so the interface never
# reads prose. "closed": the bank or reports say it is not open to new applicants
# (or no longer issued); "invitation": invitation only; "open" otherwise.
# `availabilityTier` is "reported" when only trackers say so.
AVAILABILITY_RULES = [
    (re.compile(r"\b(?:Not open to new applicants|No longer issued)\b", re.I), "closed"),
    (re.compile(r"\bInvit(?:ation|e) only\b", re.I), "invitation"),
]


def card_availability(card):
    st = card.get("status")
    if st and re.search(r"closed to new applicants", st.get("short") or "", re.I):
        return "closed", "reported" if st["confidence"] == "reported" else "unconfirmed"
    for rx, value in AVAILABILITY_RULES:
        if rx.search(card.get("notes") or ""):
            return value, "confirmed"
    return "open", "confirmed"


# A card's short name: the name people use in a sentence or a tight space,
# with the bank kept so it still says whose card it is. Only cards whose full
# name is long or carries a variant are listed; every other card's short name
# is its name. Validated below: unique, at most SHORT_NAME_MAX characters, and
# made only of words from the full name (plus "Amex" for American Express).
SHORT_NAME_MAX = 24
CARD_SHORT_NAMES = {
    "hdfc-infinia": "HDFC Infinia",
    "hdfc-diners-club-black-metal": "HDFC Diners Black Metal",
    "hdfc-diners-club-black": "HDFC Diners Black",
    "hdfc-diners-premium": "HDFC Diners Premium",
    "hdfc-diners-clubmiles": "HDFC Diners Miles",
    "hdfc-diners-rewardz": "HDFC Diners Rewardz",
    "hdfc-diners-privilege": "HDFC Diners Privilege",
    "hdfc-bizblack": "HDFC BizBlack",
    "hdfc-shoppers-stop-black": "HDFC Shoppers Stop Black",
    "hdfc-marriott-bonvoy": "HDFC Marriott Bonvoy",
    "hdfc-tata-neu-infinity": "HDFC Tata Neu Infinity",
    "hdfc-tata-neu-plus": "HDFC Tata Neu Plus",
    "axis-magnus-for-burgundy": "Axis Magnus Burgundy",
    "axis-burgundy-private": "Axis Burgundy Private",
    "axis-indianoil-premium": "IndianOil Axis Premium",
    "axis-other-eligible-cards": "Other Axis cards",
    "amex-india-platinum-travel": "Amex Platinum Travel",
    "amex-india-membership-rewards-credit-card": "Amex Membership Rewards",
    "amex-india-gold-charge": "Amex Gold",
    "amex-india-platinum-charge": "Amex Platinum",
    "amex-india-platinum-reserve": "Amex Platinum Reserve",
    "amex-india-smartearn": "Amex SmartEarn",
    "amex-india-centurion": "Amex Centurion",
    "sbi-card-miles-elite": "SBI MILES ELITE",
    "sbi-card-miles-prime": "SBI MILES PRIME",
    "sbi-card-miles": "SBI MILES",
    "sbi-air-india-signature": "Air India SBI Signature",
    "sbi-air-india-platinum": "Air India SBI Platinum",
    "sbi-card-aurum": "SBI AURUM",
    "icici-emeralde-private-metal": "ICICI Emeralde Private",
    "icici-times-black": "ICICI Times Black",
}


def card_short_name(card):
    return CARD_SHORT_NAMES.get(card["slug"], card["name"])


def check_short_names(cards, errors):
    seen = {}
    known = {c["slug"] for c in cards}
    for slug in CARD_SHORT_NAMES:
        if slug not in known:
            errors.append(f"short name for unknown card {slug}")
    for c in cards:
        short = c["shortName"]
        words = set(re.findall(r"[a-z+']+", c["name"].lower())) | {"amex"}
        if not short or len(short) > SHORT_NAME_MAX:
            errors.append(f"card {c['slug']}: short name {short!r} is empty or longer than {SHORT_NAME_MAX}")
            continue
        bad = [w for w in re.findall(r"[a-z+']+", short.lower()) if w not in words]
        if bad:
            errors.append(f"card {c['slug']}: short name {short!r} has words not in the name: {bad}")
        if short in seen:
            errors.append(f"card {c['slug']}: short name {short!r} also used by {seen[short]}")
        seen[short] = c["slug"]


def build_client(bank_outputs, programs_out, errors):
    """The slim bundle the browser gets. Order follows site.json as the site's model does."""
    with open(SITE_FILE, encoding="utf-8") as fh:
        site = json.load(fh)
    art_dir = os.path.join(REPO, "public", "card-art")
    featured = set(site.get("featured_cards") or [])

    banks = _by_order(sorted(({"slug": d["bank_slug"], "name": d["bank"], "checkedOn": d["checked_on"]}
                              for d in bank_outputs.values()), key=lambda b: b["name"]),
                      lambda b: b["slug"], site.get("bank_order"))
    bank_rank = {b["slug"]: i for i, b in enumerate(banks)}

    cards = []
    for d in bank_outputs.values():
        for c in d["cards"]:
            # A card's status (e.g. reported closed to new applicants) reaches the
            # browser only as the structured availability and its tier.
            availability, availability_tier = card_availability(c)
            cards.append({"slug": c["slug"], "name": c["name"], "shortName": card_short_name(c), "bank": d["bank_slug"], "pointsName": c["points_name"],
                          "art": os.path.exists(os.path.join(art_dir, c["slug"] + ".svg")),
                          "featured": c["slug"] in featured,
                          "availability": availability, "availabilityTier": availability_tier})
    check_short_names(cards, errors)
    cards = _by_order(cards, lambda c: c["slug"], site.get("featured_cards"))
    cards = [c for _, _, c in sorted(((bank_rank.get(c["bank"], 0), i, c) for i, c in enumerate(cards)),
                                     key=lambda t: (t[0], t[1]))]

    used = set()
    routes = []
    for d in bank_outputs.values():
        changes = {c["id"]: c for c in d.get("upcoming_changes", [])}
        for i, r in enumerate(d["transfers"]):
            if r["confidence"] == "unverified":
                continue
            used.add(r["program_slug"])
            tier = client_tier(r)
            numeric = tier != "unconfirmed"
            change = None
            u = r.get("upcoming")
            if u:
                has_rate = u.get("ratio_points") is not None
                change = {"id": u["change_id"], "effective": changes[u["change_id"]]["effective"],
                          "ratio": [u["ratio_points"], u["ratio_miles"]] if has_rate and numeric else None,
                          "caps": _client_caps(u.get("cap_terms")) if numeric else None}
            offer = None
            if numeric and r.get("offer_ratio_points"):
                offer = [r["offer_ratio_points"], r["offer_ratio_miles"]]
            route = {
                "id": f"{d['bank_slug']}#{i}", "bank": d["bank_slug"], "cards": list(r["card_slugs"]),
                "programme": r["program_slug"], "kind": r["program_kind"], "tier": tier,
                "ratio": [r["ratio_points"], r["ratio_miles"]] if numeric else None,
                "offer": offer, "group": r.get("group"),
                "caps": _client_caps(r.get("cap_terms")) if numeric else None,
                "min": _client_min(r.get("min_terms")) if numeric else None,
                "fee": _client_text(r.get("fee")) if numeric else None,
                "time": _client_text(r.get("transfer_time")) if numeric else None,
                "change": change,
            }
            for k in ("fee", "time"):
                if route[k] and CLIENT_BANNED.search(route[k]):
                    errors.append(f"client {route['id']}: {k} {route[k]!r} reads like evidence")
            routes.append(route)

    notices = []
    for d in bank_outputs.values():
        for n in d.get("card_notices", []):
            if CLIENT_BANNED.search(n["text"]):
                errors.append(f"client notice {n['effective']} {n['card_slugs']}: text reads like evidence")
            notices.append({"effective": n["effective"], "cards": list(n["card_slugs"]), "kind": n["kind"],
                            "text": n["text"]})
    notices.sort(key=lambda n: n["effective"])

    programmes = [{"slug": p["slug"], "name": p["name"], "shortName": p["short_name"], "operator": p["operator"],
                   "kind": p["kind"], "alliance": p["alliance"]}
                  for p in programs_out if p["slug"] in used]
    programmes.sort(key=lambda p: re.sub(r"^the\s+", "", p["name"], flags=re.I).lower())

    # Cap terms repeat across hundreds of rows: store each once and refer to it by index.
    terms, index = [], {}

    def ref(caps):
        if caps is None:
            return None
        out = []
        for t in caps:
            key = json.dumps(t, sort_keys=True)
            if key not in index:
                index[key] = len(terms)
                terms.append(t)
            out.append(index[key])
        return out

    for r in routes:
        r["caps"] = ref(r["caps"])
        if r["change"]:
            r["change"]["caps"] = ref(r["change"]["caps"])
    checked = sorted({b["checkedOn"] for b in banks})
    for r in routes:
        if set(r) != CLIENT_ROUTE_KEYS:
            errors.append(f"client {r['id']}: unexpected keys {sorted(set(r) ^ CLIENT_ROUTE_KEYS)}")
    return {"schema": CLIENT_SCHEMA, "checkedOn": checked[-1] if checked else None, "banks": banks,
            "cards": cards, "programmes": programmes, "capTerms": terms, "routes": routes, "notices": notices}


def client_keys(client):
    return {"cards": [c["slug"] for c in client["cards"]], "programmes": [p["slug"] for p in client["programmes"]]}


def write_client(client):
    with open(CLIENT_FILE, "w", encoding="utf-8") as fh:
        json.dump(client, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    with open(CLIENT_KEYS_FILE, "w", encoding="utf-8") as fh:
        json.dump(client_keys(client), fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")


def add_min_terms(bank_outputs, errors):
    for bank, data in bank_outputs.items():
        for i, r in enumerate(data["transfers"]):
            terms, err = parse_min(r.get("min_transfer"))
            if err:
                errors.append(f"{bank} row {i} ({r['program_slug']}): {err}")
            r["min_terms"] = terms


# Stale flags for official evidence (reported rows carry their own flag)
STALE_OFFICIAL = {("amex-india.json", 0), ("amex-india.json", 1), ("hdfc.json", 8)}

# Short corroborating-source label for official documents absorbed under another official row
OFFICIAL_CORR_NAME = {("amex-india.json", 1): "American Express India (2023 offer terms)"}

# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------


def load(fname):
    with open(os.path.join(RESEARCH, fname), encoding="utf-8") as fh:
        return json.load(fh)


def reduce_ratio(p, m):
    if p is None or m is None:
        return None, None
    f = Fraction(str(p)) / Fraction(str(m))
    return f.numerator, f.denominator


def details_for(row, short, source_name=None):
    """Reader-facing notes for a row: the conditions, the full wording of terms that
    were shortened, and what we know about the source."""
    parts = []
    if row.get("conditions"):
        parts.append(clean(row["conditions"]))
    labels = (("min_transfer", "Minimum, in the source's words"), ("cap", "Cap, in the source's words"),
              ("fee", "Fee, in the source's words"), ("transfer_time", "Transfer time, in the source's words"))
    for k, label in labels:
        v = clean(row.get(k))
        if v and v != short.get(k):
            parts.append(f"{label}: {v}")
    if row.get("source_notes"):
        name = source_name or row.get("source_name") or "the source"
        parts.append(f"About {name}: " + clean(row["source_notes"]))
    return [light_clean(p) for p in parts if light_clean(p)]


def sentences(text):
    return [x.strip() for x in re.split(r"(?<=[.;])\s+", text) if x.strip()]


def new_sentences(parts, already):
    """Only the sentences of `parts` that `already` does not contain (for merged notes)."""
    seen = set()
    for a in already:
        seen.update(sentences(a))
    out = []
    for p in parts:
        keep = [x for x in sentences(p) if x not in seen]
        seen.update(keep)
        if keep:
            out.append(" ".join(keep))
    return out


# Light cleaning of research notes for the 'details' field: drop references to the
# research process ("round one") and expand abbreviations.  Wording only, no facts.
DETAIL_SUBS = [
    ("Official (round one, ", "Official ("),
    ("(official, round one)", "(official)"),
    ("Round one has an OFFICIAL Infinia row for this partner at 2:1 (HDFC page); this reported row agrees.",
     "HDFC's own Infinia terms give the same 2:1."),
    ("Round one has an OFFICIAL Infinia row for this partner at 2:1; this reported row agrees.",
     "HDFC's own Infinia terms give the same 2:1."),
    ("Round one has an official_partial row (redemption form, NetBanking route) at 100 RP = 100 miles for "
     "Infinia/DCB; this reported row agrees.",
     "HDFC's redemption form (NetBanking route) gives the same 100 points = 100 miles for Infinia and Diners Club Black."),
    ("Round one's official redemption form says", "HDFC's official redemption form says"),
    ("Round one found no official Diners Privilege airmiles row.", "HDFC's own pages show no Diners Privilege airmiles option."),
    ("This settles round one's open question for the 2:1 rows. ", ""),
    ("Round one official T&C: transfers processed", "SBI's T&C: transfers processed"),
    ("matches round one official", "matches SBI's T&C"),
    ("(round one official)", "(SBI's T&C)"),
    ("Aurum was not in round one's SBI file; slug is new. ", ""),
    ("Extra item, outside round one's card list.", ""),
    ("Round one's 'minimum 2,000 points' came only from a search summary",
     "An earlier 'minimum 2,000 points' came only from a search summary"),
    ("from round one's search summary", "from an earlier search summary"),
    ("Agrees with round one's official_partial rows", "Agrees with Amex's offer-terms PDFs"),
    ("LFAL", "Live From A Lounge"),
    ("Not tidied: ", ""),
    # Notes written for ourselves, reworded for a reader (wording only, no facts changed).
    ("(two days before this check)", "(two days before we checked)"),
    ("which have no slug here", "which this site does not list"),
    (" Brand new: check again before publishing.", " It is brand new, so check your transfer screen first."),
    ("Ask HDFC before publishing.", "Check with HDFC before transferring."),
    ("An earlier 'minimum 2,000 points' came only from a search summary and was NOT found on any page read.",
     "A 'minimum 2,000 points' figure seen elsewhere was not found on any page we read."),
    ("from an earlier search summary were also not found on any page read",
     "mentioned elsewhere were also not found on any page we read"),
    ("is recorded here as", "is shown here as"),
    ("Ratio column header on page:", "Column in Axis's table:"),
    ("STANDARD ratio from main table;", "Standard ratio from Axis's main table;"),
    ("LIMITED-PERIOD INTRODUCTORY OFFER ratio", "Limited-period introductory offer ratio"),
    ("From an EXPIRED promotional offer", "From an expired promotional offer"),
    ("DIRECTION:", "Direction:"),
    ("was NOT found", "was not found"),
    ("The sites DISAGREE", "The sites disagree"),
    (" (see conditions)", ""),
    ("CONFLICT: ", "Conflict: "),
    ("Marked official_partial only because the ratio direction is not stated on the page.",
     "Partly confirmed only because the page does not say which way the ratio runs."),
    ("Single source for this row.", "Only one source reports this."),
]


def light_clean(s):
    s = clean(s) or ""
    for a, b in DETAIL_SUBS:
        s = s.replace(a, b)
    s = s.strip()
    if re.fullmatch(r"About [^:]+:", s):
        return ""
    if s and s[-1] not in ".!?)'\"":
        s += "."
    return s


def corr_entries(row, fname, idx, bank_source):
    """Sources a lower-ranked agreeing row contributes as corroboration."""
    out = []
    if row.get("source_quote"):
        if row.get("source_name"):
            name = row["source_name"]
        else:
            name = OFFICIAL_CORR_NAME.get((fname, idx), bank_source)
        out.append({"name": name, "url": row["source_url"], "date": row.get("source_date"),
                    "quote": row["source_quote"]})
    out.extend(row.get("corroborating_sources") or [])
    return out


def dedupe_corr(lst):
    seen, out = set(), []
    for c in lst:
        key = (c["url"], c["quote"])
        if key in seen:
            continue
        seen.add(key)
        out.append({"name": c["name"], "url": c["url"], "date": c.get("date"), "quote": c["quote"]})
    return out


# ---------------------------------------------------------------------------
# build
# ---------------------------------------------------------------------------


def build():
    research = {}
    for b in BANKS.values():
        for f in b["files"]:
            research[f] = load(f)

    all_quotes = set()
    for d in research.values():
        for t in d["transfers"]:
            if t.get("source_quote"):
                all_quotes.add(t["source_quote"])
            for c in t.get("corroborating_sources") or []:
                all_quotes.add(c["quote"])

    raw_alias_seen = {}
    errors = []
    dropped = []
    bank_outputs = {}

    for bank, meta in BANKS.items():
        bank_source = meta["source_name"]
        card_order = [c[0] for c in CARDS[bank]]
        # explode research rows into per-(card, programme) candidates
        cands = {}
        for fname in meta["files"]:
            for idx, row in enumerate(research[fname]["transfers"]):
                raw = row["program"]
                if raw not in ALIASES:
                    errors.append(f"unknown programme spelling {raw!r} in {fname}#{idx}")
                    continue
                slug = ALIASES[raw]
                if slug:
                    raw_alias_seen.setdefault(slug, set()).add(raw)
                if (fname, idx) in DROPS:
                    dropped.append((bank, fname, idx, raw, DROPS[(fname, idx)]))
                    continue
                if slug is None:
                    errors.append(f"placeholder row not listed in DROPS: {fname}#{idx}")
                    continue
                conf = CONFIDENCE_OVERRIDE.get((fname, idx), row["confidence"])
                if conf not in TIER_RANK:
                    errors.append(f"unhandled confidence {conf} in {fname}#{idx}")
                    continue
                is_offer = "Introductory Offer" in (row.get("source_quote") or "")
                for card in row["card_slugs"]:
                    cands.setdefault((card, slug), []).append(
                        dict(fname=fname, idx=idx, row=row, conf=conf, offer=is_offer))

        rows = []
        for (card, slug), lst in cands.items():
            main = [c for c in lst if not c["offer"]]
            offers = [c for c in lst if c["offer"]]
            main.sort(key=lambda c: (TIER_RANK[c["conf"]], PRIORITY.get((c["fname"], c["idx"]), 0)))
            win = main[0]
            wrow = win["row"]
            short = CURATORS[win["fname"]](wrow, card, win["idx"])
            rp, rm = reduce_ratio(wrow["ratio_points"], wrow["ratio_miles"])
            details = details_for(wrow, short, wrow.get("source_name") or bank_source)
            corr = list(wrow.get("corroborating_sources") or [])
            covered = [(win["fname"], win["idx"])]
            conflicts = []
            for other in main[1:]:
                orow = other["row"]
                op, om = reduce_ratio(orow["ratio_points"], orow["ratio_miles"])
                oname = orow.get("source_name") or OFFICIAL_CORR_NAME.get((other["fname"], other["idx"]), bank_source)
                if (op, om) == (rp, rm):
                    corr.extend(corr_entries(orow, other["fname"], other["idx"], bank_source))
                    covered.append((other["fname"], other["idx"]))
                    extra = new_sentences(details_for(orow, {}, oname), details)
                    if extra:
                        details.append(f"{oname} gives the same ratio. " + " ".join(extra))
                else:
                    conflicts.append((other, op, om))
                    details.append(f"Sources differ: {oname} gives {op}:{om}; the better-evidenced {rp}:{rm} is shown. "
                                   + " ".join(details_for(orow, {}, oname)))
            out = {
                "card_slugs": [card],
                "program": PROGRAMS[slug][0],
                "program_slug": slug,
                "program_kind": PROGRAMS[slug][3],
                "program_name_in_source": wrow["program"],
                "ratio_points": rp,
                "ratio_miles": rm,
                **{k: short.get(k) for k in ("min_transfer", "cap", "fee", "transfer_time")},
                "conditions": short.get("conditions"),
                "confidence": win["conf"],
                "source_name": wrow.get("source_name") or bank_source,
                "source_url": wrow["source_url"],
                "source_date": wrow.get("source_date"),
                "source_quote": wrow["source_quote"],
                "corroborating_sources": dedupe_corr(corr),
                "stale": bool(wrow.get("stale")) or (win["fname"], win["idx"]) in STALE_OFFICIAL,
            }
            if win["conf"] != wrow["confidence"]:
                reason = CONFIDENCE_REASON.get((win["fname"], win["idx"]))
                if not reason:
                    errors.append(f"{win['fname']}#{win['idx']}: confidence override without a reader-facing reason")
                else:
                    details.append(reason)
            if offers:
                if len(offers) != 1:
                    errors.append(f"{bank}: more than one offer row for {card}/{slug}")
                o = offers[0]
                op, om = reduce_ratio(o["row"]["ratio_points"], o["row"]["ratio_miles"])
                out["offer_ratio_points"], out["offer_ratio_miles"] = op, om
                out["offer_source_quote"] = o["row"]["source_quote"]
                if (op, om) == (rp, rm):
                    offer_txt = "Axis's introductory offer for IndiGo lists the same ratio; no end date is published."
                else:
                    offer_txt = (f"Introductory offer: {op}:{om} (no end date published); the standard ratio applies "
                                 "after it ends.")
                out["conditions"] = (out["conditions"] + " " + offer_txt).strip()
                offer_extra = new_sentences(details_for(o["row"], {}, bank_source), details)
                if offer_extra:
                    details.append("About the introductory offer: " + " ".join(offer_extra))
                covered.append((o["fname"], o["idx"]))
            out["details"] = " ".join(details) if details else None
            out["_covered"] = covered
            out["_conflicts"] = conflicts
            rows.append(out)

        # regroup cards whose rows are identical
        groups = {}
        for r in rows:
            key = json.dumps({k: v for k, v in r.items() if k not in ("card_slugs", "_covered", "_conflicts")},
                             sort_keys=True, ensure_ascii=False)
            if key in groups:
                g = groups[key]
                g["card_slugs"].extend(r["card_slugs"])
                g["_covered"].extend(r["_covered"])
                g["_conflicts"].extend(r["_conflicts"])
            else:
                groups[key] = r
        final = list(groups.values())
        for r in final:
            missing = [c for c in r["card_slugs"] if c not in card_order]
            if missing:
                errors.append(f"{bank}: card slug(s) {missing} not in card list")
            r["card_slugs"].sort(key=lambda c: card_order.index(c) if c in card_order else 999)
        final.sort(key=lambda r: (PROGRAMS[r["program_slug"]][3], r["program"],
                                  card_order.index(r["card_slugs"][0]) if r["card_slugs"][0] in card_order else 999))

        # cards
        cards_out = []
        for slug, name, points_name, notes in CARDS[bank]:
            url = None
            for fname in meta["files"]:
                for c in research[fname]["cards"]:
                    if c["slug"] == slug and c.get("card_page_url") and url is None:
                        url = c["card_page_url"]
            cards_out.append({"slug": slug, "name": name, "points_name": points_name, "card_page_url": url,
                              "notes": notes})
        checked = {research[f]["checked_on"] for f in meta["files"]}
        bank_outputs[bank] = {
            "bank": research[meta["files"][0]]["bank"],
            "bank_slug": bank,
            "checked_on": max(checked),
            "summary": SUMMARIES[bank],
            "cards": cards_out,
            "transfers": final,
        }

    programs_out = []
    used = {r["program_slug"] for b in bank_outputs.values() for r in b["transfers"]}
    for slug, (name, short, operator, kind, alliance, extra) in PROGRAMS.items():
        if slug not in used and slug not in raw_alias_seen:
            continue
        aliases = sorted(set(raw_alias_seen.get(slug, set())) | set(extra) | {name}, key=lambda a: (a.lower(), a))
        programs_out.append({"slug": slug, "name": name, "short_name": short, "operator": operator, "kind": kind,
                             "alliance": alliance, "aliases": aliases})
    programs_out.sort(key=lambda p: (p["kind"], p["name"].lower()))
    return research, all_quotes, bank_outputs, programs_out, dropped, errors


# ---------------------------------------------------------------------------
# Conflicts between sources (research/evidence/conflicts.json)
# ---------------------------------------------------------------------------
CONFLICTS_FILE = "conflicts.json"
MAX_CLAIM_WORDS = 30
CONFLICT_ACTIONS = ("mark_disputed", "add_disputed_row", "add_condition")
ISO = re.compile(r"\d{4}-\d{2}-\d{2}")


def _words(text):
    return len((text or "").split())


def check_claims(c, errors):
    """Every claim names its source, links it, dates it and says what it says, briefly."""
    for side in c.get("sides", []):
        if not side.get("label"):
            errors.append(f"conflict {c['id']}: a side has no label")
        if not side.get("claims"):
            errors.append(f"conflict {c['id']}: side {side.get('label')!r} has no claims")
        for cl in side.get("claims", []):
            where = f"conflict {c['id']} / {cl.get('source_name')}"
            if not cl.get("source_name"):
                errors.append(f"{where}: claim without source_name")
            if not str(cl.get("url", "")).startswith("https://"):
                errors.append(f"{where}: url must be https")
            if not (cl.get("date") and ISO.fullmatch(cl["date"])):
                errors.append(f"{where}: date must be YYYY-MM-DD")
            if cl.get("date_is") not in ("published", "checked"):
                errors.append(f"{where}: date_is must be 'published' or 'checked'")
            if not cl.get("quote") and not cl.get("note"):
                errors.append(f"{where}: needs a quote or a note")
            for k in ("quote", "note"):
                if _words(cl.get(k)) > MAX_CLAIM_WORDS:
                    errors.append(f"{where}: {k} is longer than {MAX_CLAIM_WORDS} words")


def _dispute(c):
    return {"id": c["id"], "question": c.get("question"),
            "sides": [{"label": sd["label"],
                       "claims": [{k: cl.get(k) for k in ("source_name", "url", "date", "date_is", "quote", "note")}
                                  for cl in sd["claims"]]} for sd in c["sides"]]}


def apply_conflicts(bank_outputs, all_quotes, errors):
    """Applies research/evidence/conflicts.json to the built rows. Changes tiers and
    wording, never a number: a disputed row keeps the ratio its source gave (the site
    shows no ratio for that tier), and a new row the bank does not list has none."""
    ev = load(CONFLICTS_FILE)
    for c in ev["conflicts"]:
        cid = c.get("id")
        if c.get("action") not in CONFLICT_ACTIONS:
            errors.append(f"conflict {cid}: unknown action {c.get('action')!r}")
            continue
        check_claims(c, errors)
        for sd in c["sides"]:
            for cl in sd["claims"]:
                if cl.get("quote"):
                    all_quotes.add(cl["quote"])
        data = bank_outputs.get(c["bank"])
        if data is None:
            errors.append(f"conflict {cid}: unknown bank {c['bank']}")
            continue
        cards = {x["slug"] for x in data["cards"]}
        target = set(c["card_slugs"])
        if target - cards:
            errors.append(f"conflict {cid}: unknown cards {sorted(target - cards)}")
        prog = c["program_slug"]
        if prog != "*" and prog not in PROGRAMS:
            errors.append(f"conflict {cid}: unknown programme {prog}")
            continue

        def matches(r):
            return (prog == "*" or r["program_slug"] == prog) and set(r["card_slugs"]) & target

        rows = [r for r in data["transfers"] if matches(r)]
        for r in rows:
            if set(r["card_slugs"]) - target:
                errors.append(f"conflict {cid}: row {r['program_slug']} also covers {sorted(set(r['card_slugs']) - target)}")

        if c["action"] == "mark_disputed":
            covered = set().union(*[set(r["card_slugs"]) for r in rows]) if rows else set()
            if covered != target:
                errors.append(f"conflict {cid}: no row for {sorted(target - covered)}")
            for r in rows:
                r["confidence"] = "disputed"
                r["conditions"] = c["conditions"]
                r["dispute"] = _dispute(c)
        elif c["action"] == "add_disputed_row":
            if rows:
                errors.append(f"conflict {cid}: a row already exists for {prog}; use mark_disputed")
                continue
            src = c["row_source"]
            name, short, operator, kind, alliance, extra = PROGRAMS[prog]
            data["transfers"].append({
                "card_slugs": sorted(target, key=lambda s: [x["slug"] for x in data["cards"]].index(s)),
                "program": name, "program_slug": prog, "program_kind": kind,
                "program_name_in_source": c.get("program_name_in_source"),
                "ratio_points": None, "ratio_miles": None,
                "min_transfer": None, "cap": None, "fee": None, "transfer_time": None,
                "conditions": c["conditions"], "confidence": "disputed",
                "source_name": src["source_name"], "source_url": src["url"], "source_date": src["date"],
                "source_quote": src.get("quote"),
                "corroborating_sources": [], "stale": False, "details": None,
                "dispute": _dispute(c),
                "_covered": [], "_conflicts": [],
            })
            data["transfers"].sort(key=lambda r: (PROGRAMS[r["program_slug"]][3], r["program"]))
        else:  # add_condition
            if not rows:
                errors.append(f"conflict {cid}: no rows to add the condition to")
            for r in rows:
                if c["condition"] not in (r.get("conditions") or ""):
                    r["conditions"] = ((r.get("conditions") or "") + " " + c["condition"]).strip()
                r["dispute"] = _dispute(c)

    # Card availability that sources report and the bank has not announced.
    for st in ev.get("card_status", []):
        sid = st.get("id")
        check_claims(st, errors)
        if st.get("confidence") not in ("reported", "disputed"):
            errors.append(f"card status {sid}: only a reported or disputed status comes from this file")
        data = bank_outputs.get(st.get("bank"))
        card = next((x for x in (data or {}).get("cards", []) if x["slug"] == st.get("card_slug")), None)
        if card is None:
            errors.append(f"card status {sid}: unknown card {st.get('card_slug')}")
            continue
        if not st.get("text") or not st.get("short"):
            errors.append(f"card status {sid}: needs text and a short form")
        for sd in st["sides"]:
            for cl in sd["claims"]:
                if cl.get("quote"):
                    all_quotes.add(cl["quote"])
        card["status"] = {"text": st["text"], "short": st.get("short"), "confidence": st["confidence"],
                          "sources": _dispute(st)["sides"]}
    return ev


def write_outputs(bank_outputs, programs_out):
    os.makedirs(OUT_BANKS, exist_ok=True)
    for bank, data in bank_outputs.items():
        clean_data = dict(data)
        clean_data["transfers"] = [{k: v for k, v in r.items() if not k.startswith("_")} for r in data["transfers"]]
        with open(os.path.join(OUT_BANKS, f"{bank}.json"), "w", encoding="utf-8") as fh:
            json.dump(clean_data, fh, indent=2, ensure_ascii=False)
            fh.write("\n")
    with open(os.path.join(OUT_DIR, "programs.json"), "w", encoding="utf-8") as fh:
        json.dump(programs_out, fh, indent=2, ensure_ascii=False)
        fh.write("\n")


# ---------------------------------------------------------------------------
# validation
# ---------------------------------------------------------------------------


def validate(research, all_quotes, bank_outputs, programs_out, dropped, errors):
    prog = {p["slug"]: p for p in programs_out}
    for bank, data in bank_outputs.items():
        card_slugs = {c["slug"] for c in data["cards"]}
        pairs = {}
        for i, r in enumerate(data["transfers"]):
            where = f"{bank} row {i} ({r['program_slug']})"
            if not r["card_slugs"]:
                errors.append(f"{where}: empty card_slugs")
            for c in r["card_slugs"]:
                if c not in card_slugs:
                    errors.append(f"{where}: card {c} not in cards")
                key = (c, r["program_slug"])
                if key in pairs:
                    errors.append(f"{where}: duplicate (card, programme) {key}")
                pairs[key] = i
            p = prog.get(r["program_slug"])
            if not p:
                errors.append(f"{where}: programme not in programs.json")
            elif p["kind"] != r["program_kind"]:
                errors.append(f"{where}: kind mismatch")
            if r["confidence"] not in TIER_RANK:
                errors.append(f"{where}: bad confidence {r['confidence']}")
            rp, rm = r["ratio_points"], r["ratio_miles"]
            if rp is None or rm is None:
                if not (rp is None and rm is None and r["confidence"] == "disputed"):
                    errors.append(f"{where}: null ratio outside a disputed row")
            else:
                if not (isinstance(rp, int) and isinstance(rm, int) and rp > 0 and rm > 0):
                    errors.append(f"{where}: ratio not positive integers")
                elif Fraction(rp, rm).numerator != rp:
                    errors.append(f"{where}: ratio {rp}:{rm} not reduced")
            for k in ("offer_ratio_points", "offer_ratio_miles"):
                if k in r and not (isinstance(r[k], int) and r[k] > 0):
                    errors.append(f"{where}: bad {k}")
            if r["confidence"] in ("official", "official_partial", "reported"):
                if not r.get("source_url") or not r.get("source_quote"):
                    errors.append(f"{where}: missing source_url/source_quote")
            if r["confidence"] == "disputed" and not r.get("conditions"):
                errors.append(f"{where}: disputed row without conditions")
            for k in ("min_transfer", "cap", "fee", "transfer_time"):
                v = r.get(k)
                if v is not None and (len(v) > MAX_SHORT or '"' in v or "'" in v):
                    errors.append(f"{where}: short field {k} too long or quoted: {v!r}")
            if r.get("source_quote") and r["source_quote"] not in all_quotes:
                errors.append(f"{where}: source_quote not byte-identical to research")
            if r.get("offer_source_quote") and r["offer_source_quote"] not in all_quotes:
                errors.append(f"{where}: offer_source_quote not in research")
            for c in r["corroborating_sources"]:
                if c["quote"] not in all_quotes:
                    errors.append(f"{where}: corroborating quote not in research ({c['name']})")
            for k in READER_FIELDS:
                hit = process_word(r.get(k))
                if hit:
                    errors.append(f"{where}: {k} reads like an internal note ({hit!r})")
            if r.get("upcoming"):
                hit = process_word(r["upcoming"].get("note"))
                if hit:
                    errors.append(f"{where}: upcoming note reads like an internal note ({hit!r})")
            if r.get("cap") and re.search(r"\d", r["cap"]) and not r.get("cap_terms"):
                errors.append(f"{where}: cap {r['cap']!r} has a number but no structured cap_terms")
            if r["source_date"] is not None and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", r["source_date"]):
                errors.append(f"{where}: bad source_date")

    for bank, data in bank_outputs.items():
        for text, where in ([(data["summary"], f"{bank} summary")]
                            + [(c["notes"], f"{bank} card {c['slug']} notes") for c in data["cards"]]
                            + [(n["text"], f"{bank} card notice") for n in data.get("card_notices", [])]
                            + [(c["status"]["text"], f"{bank} card {c['slug']} status") for c in data["cards"] if c.get("status")]):
            hit = process_word(text)
            if hit:
                errors.append(f"{where}: reads like an internal note ({hit!r})")
    errors.extend(check_guides_prose())

    # round trip: every kept research row is covered card by card with an equivalent ratio
    dropped_keys = {(f, i) for _, f, i, _, _ in dropped}
    for bank, meta in BANKS.items():
        out = bank_outputs[bank]["transfers"]
        for fname in meta["files"]:
            for idx, row in enumerate(research[fname]["transfers"]):
                if (fname, idx) in dropped_keys:
                    continue
                slug = ALIASES.get(row["program"])
                rr = reduce_ratio(row["ratio_points"], row["ratio_miles"])
                is_offer = "Introductory Offer" in (row.get("source_quote") or "")
                for card in row["card_slugs"]:
                    ok = False
                    for r in out:
                        if card in r["card_slugs"] and r["program_slug"] == slug:
                            if is_offer:
                                ok = (r.get("offer_ratio_points"), r.get("offer_ratio_miles")) == rr
                            else:
                                ok = (r["ratio_points"], r["ratio_miles"]) == rr
                            break
                    if not ok:
                        errors.append(f"round-trip: {fname}#{idx} {row['program']} / {card} ratio {rr} not covered")
    return errors


# Words that belong to our working notes, not to a page a reader sees. Any reader-facing
# field (row notes, conditions, short terms, card notes, bank summaries, notices, guide
# prose) containing one fails the build.
PROCESS_WORDS = [
    r"\bresearch(?:ed|er|ers)?\b", r"\bround (?:one|two)\b", r"\b(?:sub)?agents?\b", r"\bcurat(?:ion|ed|or)\b",
    r"CURATION_NOTES", r"\.json\b", r"\.py\b", r"\bslugs?\b", r"\bthis check\b", r"\bbefore publishing\b",
    r"\bsearch[- ](?:summary|tool)\b", r"\bmerged\b", r"\bevidence file\b", r"\bscratchpad\b", r"\bTODO\b",
    r"\bofficial_partial\b", r"\bunverified\b",
]
READER_FIELDS = ("details", "conditions", "cap", "min_transfer", "fee", "transfer_time")
_PROCESS_RE = re.compile("|".join(PROCESS_WORDS), re.I)


def process_word(text):
    """The first process word in `text`, or None."""
    if not text:
        return None
    m = _PROCESS_RE.search(text)
    return m.group(0) if m else None


def check_guides_prose():
    """Guides are written by hand, outside this build, but they are reader-facing too."""
    errs = []
    gdir = os.path.join(OUT_DIR, "guides")
    if not os.path.isdir(gdir):
        return errs
    for f in sorted(os.listdir(gdir)):
        if not f.endswith(".json"):
            continue
        with open(os.path.join(gdir, f), encoding="utf-8") as fh:
            g = json.load(fh)
        texts = [g.get("title"), g.get("dek")] + list(g.get("intro", [])) + list(g.get("short", [])) + list(g.get("outro", []))
        for pk in g.get("picks", []):
            texts += [pk.get("label"), pk.get("body")]
        for sec in g.get("sections", []):
            texts += [sec.get("heading")] + list(sec.get("body", []))
        for ck in g.get("checks", []):
            texts += [ck.get("title")] + list(ck.get("body", []))
        for rl in g.get("rules", []):
            texts += list(rl.get("items", []))
        for t in texts:
            hit = process_word(t)
            if hit:
                errs.append(f"guide {f}: reads like an internal note ({hit!r})")
    return errs


def report(bank_outputs, programs_out, dropped):
    print("Deliberately dropped research rows:")
    for bank, f, i, raw, reason in dropped:
        print(f"  - {f}#{i} [{bank}] {raw!r}: {reason}")
    print()
    hdr = f"{'bank':<12}{'cards':>6}{'rows':>6}{'official':>10}{'off_part':>10}{'reported':>10}{'disputed':>10}{'progs':>7}"
    print(hdr)
    print("-" * len(hdr))
    for bank, d in bank_outputs.items():
        cnt = {k: 0 for k in TIER_RANK}
        for r in d["transfers"]:
            cnt[r["confidence"]] += 1
        progs = {r["program_slug"] for r in d["transfers"]}
        print(f"{bank:<12}{len(d['cards']):>6}{len(d['transfers']):>6}{cnt['official']:>10}"
              f"{cnt['official_partial']:>10}{cnt['reported']:>10}{cnt['disputed']:>10}{len(progs):>7}")
    used = {r["program_slug"] for d in bank_outputs.values() for r in d["transfers"]}
    kinds = {}
    for p in programs_out:
        if p["slug"] in used:
            kinds[p["kind"]] = kinds.get(p["kind"], 0) + 1
    print()
    print(f"Distinct programmes overall: {len(used)} ({', '.join(f'{k}: {v}' for k, v in sorted(kinds.items()))})")


# ---------------------------------------------------------------------------
# Announced changes (effective dates in the future), for any bank
# ---------------------------------------------------------------------------
# Evidence: research/evidence/<bank>-upcoming-changes.json (today only Axis), read
# on the bank's own notices: {"checked_on", "changes": [{"effective", "card_slugs",
# "scope", "old_ratio", "new_ratio", "other", "confidence", "source_name",
# "source_url", "source_quote"}, ...]}. Today's rows keep today's ratios; an
# announced change is attached to the rows it clearly covers, with its effective
# date. A row is "clearly covered" only when its card (and group, where the bank
# has partner groups) match and its current ratio is the old ratio the notice
# replaces ("1:2 for most Group A partners"). Other rows of those cards (in that
# group) get the notice's own wording and no computed rate, so the site shows no
# number for them after the date.
#
# To add an announced change: add the notice to the bank's evidence file, then one
# entry here. `index` is the change's position in that file's "changes"; `group`
# is None for a bank without partner groups; `issuer` is how the note names the bank; `new_cap` is the new yearly cap text
# (parsed by CAP_RULES) or None when the notice keeps today's caps (the evidence's
# "other" must then say "limits not changed"). Rows a change covers must not mix
# affected and unaffected cards (split the row in the evidence if they do).

ANNOUNCED_CHANGES = [
    {"bank": "axis", "evidence": "axis-upcoming-changes.json", "index": 0, "id": "axis-atlas-2027-group-a",
     "issuer": "Axis", "group": "A", "old": (1, 2), "new": (2, 1), "new_cap": None},
    {"bank": "axis", "evidence": "axis-upcoming-changes.json", "index": 1, "id": "axis-atlas-2027-group-b",
     "issuer": "Axis", "group": "B", "old": (1, 2), "new": (1, 1), "new_cap": None},
    {"bank": "axis", "evidence": "axis-upcoming-changes.json", "index": 2, "id": "axis-magnus-for-burgundy-2027-group-a",
     "issuer": "Axis", "group": "A", "old": (5, 4), "new": (5, 2), "new_cap": "1,50,000 EDGE Reward Points a year (Group A)"},
    {"bank": "axis", "evidence": "axis-upcoming-changes.json", "index": 3, "id": "axis-magnus-for-burgundy-2027-group-b",
     "issuer": "Axis", "group": "B", "old": (5, 4), "new": (5, 3), "new_cap": "6,00,000 EDGE Reward Points a year (Group B)"},
]
# Card-level dated changes that are not transfer rates (fees, pooling) or that word
# a rate change for the reader. Each must be backed by text in the bank's changes
# evidence (`backed_by`, checked below). Wording only, no new facts.
NOTICE_ATLAS = "https://www.axis.bank.in/docs/default-source/default-document-library/terms-and-conditions-for-revision-of-axis-atlas-credit-card.pdf"
NOTICE_MFB = "https://www.axis.bank.in/docs/default-source/default-document-library/terms-and-conditions-for-revision-of-magnus-burgundy-credit-card.pdf"
CARD_NOTICES = [
    {"bank": "axis", "evidence": "axis-upcoming-changes.json",
     "card_slugs": ["axis-atlas"], "effective": "2027-01-01", "kind": "transfer",
     "text": "Transfer ratios change: 2 EDGE Miles = 1 partner mile or point for Group A, 1 EDGE Mile = 1 for Group B. Axis's notice does not change the yearly transfer caps.",
     "source_name": "Axis Bank notice: Important updates to your ATLAS Credit Card", "source_url": NOTICE_ATLAS,
     "backed_by": ["For Group A: 2 EDGE Miles = 1 Partner Mile/ Point", "Annual transfer limits not changed by this notice"]},
    {"bank": "axis", "evidence": "axis-upcoming-changes.json",
     "card_slugs": ["axis-atlas"], "effective": "2027-07-01", "kind": "fee",
     "text": "Annual fee rises from Rs 5,000 to Rs 10,000 plus taxes, for renewals on or after this date.",
     "source_name": "Axis Bank notice: Important updates to your ATLAS Credit Card", "source_url": NOTICE_ATLAS,
     "backed_by": ["annual fee INR 5,000 -> INR 10,000 + taxes effective 2027-07-01"]},
    {"bank": "axis", "evidence": "axis-upcoming-changes.json",
     "card_slugs": ["axis-magnus-for-burgundy"], "effective": "2027-01-01", "kind": "transfer",
     "text": "Transfer ratios change to 5 EDGE Reward Points = 2 partner miles or points for Group A and 5 = 3 for Group B, with yearly caps of 1,50,000 points (Group A) and 6,00,000 points (Group B).",
     "source_name": "Axis Bank notice: Important updates to your MAGNUS for BURGUNDY Credit Card", "source_url": NOTICE_MFB,
     "backed_by": ["Group A | 1.5 Lakh EDGE REWARD Points | 5 EDGE REWARD Points= 2 Partner Miles/ Points",
                   "B | 6 Lakh EDGE REWARD Points | 5 EDGE REWARD Points= 3 Partner Miles/ Points"]},
    {"bank": "axis", "evidence": "axis-upcoming-changes.json",
     "card_slugs": ["axis-magnus-for-burgundy"], "effective": "2027-04-01", "kind": "pooling",
     "text": "Points can no longer be combined with points from other Axis cards for redemption or miles transfer.",
     "source_name": "Axis Bank notice: Important updates to your MAGNUS for BURGUNDY Credit Card", "source_url": NOTICE_MFB,
     "backed_by": ["From 2027-04-01 Magnus for Burgundy points cannot be clubbed with points from other Axis cards/products for redemption or miles transfer"]},
    {"bank": "axis", "evidence": "axis-upcoming-changes.json",
     "card_slugs": ["axis-magnus-for-burgundy"], "effective": "2027-07-01", "kind": "fee",
     "text": "Annual fee becomes Rs 40,000 plus taxes, with a spend-based waiver set out in the notice.",
     "source_name": "Axis Bank notice: Important updates to your MAGNUS for BURGUNDY Credit Card", "source_url": NOTICE_MFB,
     "backed_by": ["From 2027-07-01 annual fee INR 40,000 + taxes"]},
    {"bank": "axis", "evidence": "axis-upcoming-changes.json",
     "card_slugs": ["axis-magnus"], "effective": "2027-04-01", "kind": "pooling",
     "text": "Axis's Magnus notice restricts combining Magnus points with other Axis cards' points. It does not change Magnus transfer ratios or caps.",
     "source_name": "Axis Magnus card page (links Axis's notice)", "source_url": "https://www.axis.bank.in/cards/credit-card/axis-bank-magnus-credit-card",
     "backed_by": ["Regular Magnus notice (same date) changes rewards, fee and pooling but NOT transfer ratios or limits",
                   "Regular Magnus has no transfer-ratio change (only rewards, a 1 Apr 2027 pooling restriction and a 1 Jul 2027 fee change)"]},
    {"bank": "axis", "evidence": "axis-upcoming-changes.json",
     "card_slugs": ["axis-magnus"], "effective": "2027-07-01", "kind": "fee",
     "text": "Axis's Magnus notice changes the annual fee from this date; the new amount is not stated on the card page.",
     "source_name": "Axis Magnus card page (links Axis's notice)", "source_url": "https://www.axis.bank.in/cards/credit-card/axis-bank-magnus-credit-card",
     "backed_by": ["a 1 Jul 2027 fee change"]},
]
GROUP_RE = re.compile(r"^Group ([AB]) partner\.")
NOTICE_KEYS = ("card_slugs", "effective", "kind", "text", "source_name", "source_url")


def add_axis_groups(bank_outputs, errors):
    """Axis splits its partners into Group A and Group B (each with its own caps): read it from each row's conditions."""
    for i, r in enumerate(bank_outputs["axis"]["transfers"]):
        m = GROUP_RE.match(r.get("conditions") or "")
        if not m:
            errors.append(f"axis row {i}: no 'Group A/B partner.' in conditions")
            continue
        r["group"] = m.group(1)


def add_announced_changes(bank_outputs, errors):
    """Adds `upcoming` to the rows each announced change covers, and the changes and card notices to the bank files."""
    evidence = {}

    def ev_for(name):
        if name not in evidence:
            evidence[name] = load(name)
        return evidence[name]

    per_bank = {}
    for spec in ANNOUNCED_CHANGES:
        cid, group, old, new, new_cap = spec["id"], spec["group"], spec["old"], spec["new"], spec["new_cap"]
        data = bank_outputs.get(spec["bank"])
        if data is None:
            errors.append(f"{cid}: unknown bank {spec['bank']}")
            continue
        ev = ev_for(spec["evidence"])
        c = ev["changes"][spec["index"]]
        cards = {x["slug"] for x in data["cards"]}
        if not c["new_ratio"].startswith(f"{new[0]}:{new[1]} ") or not c["old_ratio"].startswith(f"{old[0]}:{old[1]} "):
            errors.append(f"{cid}: ratios do not match evidence change #{spec['index']}")
        if group is not None and c["scope"] != f"Group {group} partners":
            errors.append(f"{cid}: scope {c['scope']!r} is not Group {group}")
        for slug in c["card_slugs"]:
            if slug not in cards:
                errors.append(f"{cid}: unknown card {slug}")
        # A change with no new cap keeps today's caps; the notice must say so.
        if new_cap is None and not re.search(r"limits? not changed|no limit change", c.get("other") or ""):
            errors.append(f"{cid}: no new cap given, but the evidence does not say the caps are unchanged")
        per_bank.setdefault(spec["bank"], {"changes": [], "checked_on": set()})
        per_bank[spec["bank"]]["changes"].append({
            "id": cid, "effective": c["effective"], "card_slugs": c["card_slugs"], "group": group,
            "old_ratio_points": old[0], "old_ratio_miles": old[1],
            "new_ratio_points": new[0], "new_ratio_miles": new[1], "new_cap": new_cap,
            "confidence": c["confidence"], "source_name": c["source_name"], "source_url": c["source_url"],
            "source_quote": c["source_quote"],
        })
        per_bank[spec["bank"]]["checked_on"].add(ev["checked_on"])
        scope = f"Group {group} partners" if group else "partners"
        for r in data["transfers"]:
            if (group is not None and r.get("group") != group) or not set(r["card_slugs"]) & set(c["card_slugs"]):
                continue
            if set(r["card_slugs"]) - set(c["card_slugs"]):
                errors.append(f"{cid}: row for {r['program_slug']} mixes affected and unaffected cards")
            if "upcoming" in r:
                errors.append(f"{cid}: row for {r['program_slug']} already has an upcoming change")
            covered = (r["ratio_points"], r["ratio_miles"]) == old
            r["upcoming"] = {
                "change_id": cid, "effective": c["effective"],
                "ratio_points": new[0] if covered else None, "ratio_miles": new[1] if covered else None,
                "cap": new_cap,
                "note": None if covered else (
                    f"{spec['issuer']}'s notice sets one rate for {scope} from this date but does not list them by "
                    f"name. This partner is not at the rate the notice replaces ({old[0]}:{old[1]}), so we show the "
                    f"notice's wording, not a new rate: \"{c['source_quote']}\""),
            }

    notices = {}
    for n in CARD_NOTICES:
        data = bank_outputs.get(n["bank"])
        if data is None:
            errors.append(f"card notice {n['effective']}: unknown bank {n['bank']}")
            continue
        ev_text = json.dumps(ev_for(n["evidence"]), ensure_ascii=False)
        for b in n["backed_by"]:
            if b not in ev_text:
                errors.append(f"card notice {n['effective']} {n['card_slugs']}: {b!r} not in evidence")
        cards = {x["slug"] for x in data["cards"]}
        for slug in n["card_slugs"]:
            if slug not in cards:
                errors.append(f"card notice: unknown card {slug}")
        notices.setdefault(n["bank"], []).append({k: n[k] for k in NOTICE_KEYS})
        per_bank.setdefault(n["bank"], {"changes": [], "checked_on": set()})["checked_on"].add(ev_for(n["evidence"])["checked_on"])

    for bank, got in per_bank.items():
        data = bank_outputs[bank]
        data["upcoming_changes"] = got["changes"]
        data["card_notices"] = notices.get(bank, [])
        if len(got["checked_on"]) != 1:
            errors.append(f"{bank}: announced changes come from evidence checked on different dates {sorted(got['checked_on'])}")
        data["changes_checked_on"] = max(got["checked_on"])


# ---------------------------------------------------------------------------
# Card facts (fees, earning, eligibility, perks): research/card_facts.py
# ---------------------------------------------------------------------------


def _card_facts_module():
    """research/card_facts.py, loaded by path (the build runs with -I, so not from sys.path)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("card_facts", os.path.join(HERE, "card_facts.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _module(name):
    """A sibling module in research/, loaded by path (the build runs with -I, so not from sys.path)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, f"{name}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def add_card_facts(bank_outputs, client, errors):
    """Validates the card facts and the written verdicts that rest on them; returns a writer for both files."""
    module = _card_facts_module()
    facts = module.add_card_facts(bank_outputs, client, CLIENT_BANNED, errors)
    verdicts_module = _module("card_verdicts")
    verdicts = verdicts_module.build_verdicts(facts, client, errors)

    def write():
        module.write_card_facts(OUT_DIR, facts)
        verdicts_module.write_verdicts(OUT_DIR, verdicts)
    return write


# ---------------------------------------------------------------------------
# Programme profiles (the airline or hotel group, routes, award prices): research/programme_profiles.py
# ---------------------------------------------------------------------------


def _programme_profiles_module():
    """research/programme_profiles.py, loaded by path like card_facts.py."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("programme_profiles", os.path.join(HERE, "programme_profiles.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def add_programme_profiles(client, errors):
    """Validates the programme evidence; returns a writer for programme-profiles.json."""
    module = _programme_profiles_module()
    content = module.add_programme_profiles(client, CLIENT_BANNED, errors)
    return lambda: module.write_programme_profiles(OUT_DIR, content)


def main():
    research, all_quotes, bank_outputs, programs_out, dropped, errors = build()
    apply_conflicts(bank_outputs, all_quotes, errors)
    add_axis_groups(bank_outputs, errors)
    add_announced_changes(bank_outputs, errors)
    add_cap_terms(bank_outputs, errors)
    add_min_terms(bank_outputs, errors)
    client = build_client(bank_outputs, programs_out, errors)
    write_card_facts = add_card_facts(bank_outputs, client, errors)
    write_profiles = add_programme_profiles(client, errors)
    errors = validate(research, all_quotes, bank_outputs, programs_out, dropped, errors)
    report(bank_outputs, programs_out, dropped)
    if errors:
        # Nothing is written: src/data keeps the last valid build.
        print("\nVALIDATION FAILED (nothing written):")
        for e in errors:
            print("  - " + e)
        sys.exit(1)
    write_outputs(bank_outputs, programs_out)
    write_client(client)
    write_card_facts()
    write_profiles()
    print("\nValidation passed.")


if __name__ == "__main__":
    main()
