# Curation notes: guide data build (10 Dec 2026)

Built by `build_guide_data.py` from `../research/*.json`. The research files were not changed. Every judgement call below is also coded in the tables in the script (`ALIASES`, `PROGRAMS`, `CARDS`, `DROPS`, `PRIORITY`, `CONFIDENCE_OVERRIDE`, the `*_curate` functions, `DETAIL_SUBS`).

## Method
- Each research row is split into one row per (card, programme) and given a confidence rank: official > official_partial > reported > disputed. The highest-ranked row wins. A lower-ranked row with the **same** reduced ratio is merged in: its source and quote go into `corroborating_sources` and its notes go into `details`. A lower-ranked row with a **different** ratio would be kept out and logged as a conflict in `details`. This build found no conflicts.
- After that, cards whose rows are identical in every field are grouped back into one row.
- Ratios are reduced by GCD only (exact fractions, no rounding): 100:100 -> 1:1, 200:100 -> 2:1, 400:100 -> 4:1, 1000:100 -> 10:1, 333:100 and 667:100 stay as they are, 1 : 0.5 -> 2:1, 1 : 1.5 -> 2:3.
- `min_transfer`, `cap`, `fee` and `transfer_time` were rewritten as short phrases. The full source wording for these fields is kept in `details` under "Minimum (Cap, Fee, Transfer time), in the source's words". `details` is the evidence `conditions` and `source_notes` (as "About <source>: ..."), cleaned by `DETAIL_SUBS` so it reads as plain explanation; the build fails if a reader-facing field contains a word from `PROCESS_WORDS`. Notes from a merged lower-tier row or an introductory offer add only sentences not already present.
- Extra fields: `program_name_in_source` (the raw spelling) on every row; `offer_ratio_points`, `offer_ratio_miles` and `offer_source_quote` on Axis IndiGo rows.

## Programme identity
- Merged into one programme each:
  - Accor: 8 spellings -> **ALL Accor** (the programme's current name).
  - British Airways: Executive Club, Avios and "The British Airways Club" -> **The British Airways Club**.
  - Cathay: "Cathay", "Cathay Pacific", "Asia Miles" and "Cathay Pacific Cathay" -> **Cathay (Asia Miles)**.
  - Air Canada -> **Air Canada Aeroplan**; Air France -> **Air France-KLM Flying Blue**.
  - "Air India Flying Returns" (SBI) -> **Air India Maharaja Club**. The SBI row's `conditions` says SBI still uses the old name.
  - Orchid Hotels (SBI) and Orchid Rewards (Axis) -> **Orchid Rewards**.
- Kotak Air+ and Kotak Solitaire tables name only the airline or hotel group ("Etihad Airways", "Qatar Airways", "United Airlines", "Cathay Pacific", "Air India", "Accor", "Marriott"). Each one was mapped to that company's only loyalty programme. The Kotak Air+ rows say in `conditions` that Kotak names only the airline or hotel group.
- Kept separate: Finnair Plus, Qatar Airways Privilege Club and The British Airways Club, even though all three use Avios.
- Alliances were filled from general knowledge, and only for the 21 airline programmes I am sure of. The rest are null: Emirates, Etihad, IndiGo, SpiceJet, AirAsia, Air Arabia and all hotels.

## Dropped rows (11)
- `hdfc.json#3, #5, #6`: placeholder programmes ("SmartBuy miles-transfer partners ..."). Their ceilings (up to 1 / 1.0 / 0.5 airmile per point) and the caps (1,50,000 a month on Infinia, 50,000 a month on Regalia Gold) moved to card notes and the HDFC summary.
- `hdfc.json#13` (Regalia Activ) and `#14` (Shoppers Stop Black): placeholders with no partner named. Both cards are kept, with a note and no transfer row.
- `hdfc.json#15`: the Marriott Bonvoy HDFC co-brand card earns Bonvoy points directly, so it is not a transfer. The card is kept with a note.
- `reported-hdfc.json#68`: disputed placeholder ("all 22 SmartBuy partners" for BizBlack, no per-partner ratios). It is now a sentence in the HDFC summary, naming both sources and dates.
- `sbi-card.json#24`: the Air India SBI Signature/Platinum FAQ gives the minimum, the multiples and the timing but no ratio. An official row cannot have a null ratio, so these facts moved into the two card notes. Both cards are kept.
- `amex-india.json#2` and `icici.json#0`: "unverified" rows from search summaries, with no quote. Reported rows (Air India for Amex; 1:1 for ICICI) replace them.
- `reported-icici.json#2`: disputed row with no identifiable card ("other eligible" ICICI cards, 6:1). It is now a sentence in the ICICI summary.

## Merged rows (higher tier kept, lower tier added as corroboration)
- **SBI**: 11 reported tracker rows were merged into SBI's official rows. These are the 2:1 rows (Air Arabia, Emirates, Ethiopian, JAL, Saudia, Turkish, United, Accor, Club ITC, Jumeirah) and Shangri-La 6:1. They stay `official_partial` with SBI as the source. `conditions` says the bank gives the ratio without saying which way it runs, and that the trackers read it as Travel Credits first. Trackers give a 1,000 minimum where SBI says 2,000; SBI's value was kept and the conflict is in `details`.
- **HDFC Infinia**: official Turkish, Accor and LifeMiles rows (2:1) were merged with the PointsMath rows. The Diners Club Black parts of those PointsMath rows stay `reported`.
- **HDFC Infinia and Diners Club Black, KrisFlyer**: the official_partial redemption-form row (100:100) was merged with the PointsMath SmartBuy row (1:1). Diners Club Miles uses the same form row but has a different fee, so it is a separate row.
- **Amex Marriott**: the 2025 offer PDF wins for Platinum and Centurion, with the 2023 PDF and the trackers as corroboration. The 2023 PDF wins for the other five cards. Both rows are `official_partial` and `stale: true`. `conditions` says the evidence is an expired offer and that trackers reported 1:1 in Aug 2026.
- **Axis IndiGo BluChip**: standard and introductory-offer rows became one row per card. That row has the standard ratio in `ratio_*` and the offer ratio in `offer_ratio_*` plus a `conditions` sentence. No end date is published. I chose the standard ratio as the main value because Axis's main table lists it and the offer can be withdrawn at any time. No (card, programme) pair is duplicated anywhere, so there are no deliberately distinguished duplicate rows.

## Confidence changes and other calls
- **SBI Orchid Rewards** changed from `official_partial` to **`disputed`**, with null ratios. SBI prints the ratio as "1B:1", which is unreadable, while Magnify and PointsMath list 1:1. An official row with a null ratio is not allowed, and dropping the row would hide a partner that SBI lists.
- **HDFC Diners Club Premium -> Air India** is kept as `official_partial` with `stale: true`. The source is HDFC's live card page. `conditions` says the text also lists Jet Airways and that nothing else confirms it.
- **HDFC Superia** keeps the form's 667:100 as `official_partial`. `conditions` notes that HDFC's own Superia page says 0.7 per point. Two official sources conflict here, and I did not pick one.
- **HDFC reported rows are split by card**: Infinia, Diners Club Black (with Black Metal where trackers name it) and Regalia Gold have different caps, so their rows stay separate.
- **Amex rows sourced before November** say in `conditions` that the ratio may now differ by card, because points have been kept per card since 15 Nov 2026. The Air India rows (8 Dec 2026) already have per-card ratios.
- **Cards kept without a transfer row**: HDFC Marriott Bonvoy, Tata Neu Infinity and Tata Neu Plus (the evidence says there is no transfer option); HDFC Regalia Activ and Shoppers Stop Black (an airmiles option exists but no partner is named); Air India SBI Signature and Platinum (ratio not stated).
- **Card names**: cleaned display names; research slugs unchanged. Axis's catch-all column is the card "Other eligible Axis cards". New slugs from the reported files (`sbi-card-aurum`, `hdfc-bizpower`, `hdfc-bizblack`) are kept, with `card_page_url` null.
- `source_date` is null on every official row, because no bank document carries a publication date. The research checked date is in `checked_on`.

## Open questions for the owner
1. **Superia**: is it 667 points = 100 miles (redemption form) or 0.7 miles per point (card page)? Ask HDFC.
2. **SBI direction and Orchid**: the uneven SBI ratios rely on trackers for their direction, and Orchid is "1B:1". Can SBI confirm?
3. **Axis "Other eligible cards"**: in this column, the 7 partners whose ratios are reduced on every other card (ALL Accor, Cathay, Finnair, IndiGo, Qatar, British Airways, Vietnam) show 10:1, while most of the others show 20:1. That is the reverse of every other column, and the IndiGo introductory offer (20:1) is worse than its standard ratio (10:1). The research parsed this correctly and it matches the page as captured, but it may be a column error on Axis's page. Worth a second look before publishing.
4. **Names**: Air Arabia's programme is shown as "Air Arabia AirRewards" (SBI writes "AA Rewards"; Magnify writes "AirRewards"). Cathay is shown as "Cathay (Asia Miles)": the programme calls itself "Cathay", and Asia Miles is the currency. Confirm the preferred display names.
5. **HDFC Diners Club Black Metal** probably shares Diners Club Black's 22 SmartBuy partners, but trackers name it only for Air India and Marriott. Should we add it to the other rows?
6. **HDFC BizBlack**: PointsMath's hotel column is headed "Biz Black & Regalia Gold", but the research did not attach BizBlack to those hotel rows, so I did not either. Should it be added once confirmed?
7. **Amex**: these rows predate the 15 Nov 2026 per-card change: Marriott (offer PDFs), Hilton, Virgin Atlantic, KrisFlyer, Asia Miles, British Airways and Qatar. They need re-checking against a cardholder's live transfer page.
8. **HDFC fee "None for this card"** on Infinia rows comes from the redemption form's fee waiver. Confirm it also covers SmartBuy transfers.

## Structured caps (added 10 Dec 2026)
- `cap_terms` is derived from the short `cap` text by `parse_cap` (`CAP_RULES` in the script). Axis group caps are per customer ID per calendar year and shared by every partner in the group; the Miles & More limit (2,00,000 miles a year) is counted in programme miles. Kotak Air's 1,00,000 Air Miles is per card account per calendar year, shared by all partners. Infinia's 1,50,000 a month is shared with SmartBuy flight and hotel bookings; Regalia Gold's 50,000 a month covers all SmartBuy miles transfers.
- Amex's "900,000 points per transaction or calendar year" does not say which; it is stored as `transaction_or_year` and worked examples read it as yearly (it never binds at 1,00,000).
- Announced changes with no new cap (Atlas, 1 Jan 2027) keep today's `cap_terms`; the build checks that the evidence says the limits are unchanged.

## Source conflicts (evidence/conflicts.json, added 10 Dec 2026)
- **HDFC -> Marriott Bonvoy** (Infinia, Diners Club Black and Black Metal, Regalia Gold, BizPower): now `disputed`. For: PointsMath (30 Sep 2025, author's own transfer), CardInsider (1 Oct 2025), PointsMath's table (15 Aug 2026), Live From A Lounge for BizPower (26 Jul 2026). Against: PickMyCard (26 Jul 2026: "HDFC does not carry Marriott Bonvoy as a transfer partner"), CardExpress (9 Dec 2026) and Book1A (5 Oct 2026) list no direct route. The trackers' ratios stay in the data but the site shows no ratio or worked example for this tier.
- **Kotak Air+ -> Air India Maharaja Club**: new `disputed` row with no ratio. Kotak's own Air+ ratio document omits Air India; Book1A cites Air India's own Kotak partner page (checked 21 Jun 2026) for 2:1, and CardExpress and CardInsider agree. The card note now points to the row.
- **Axis Atlas -> ALL Accor**: stays `official` at 2:1; `conditions` notes that Book1A reports Accor's own Axis partner page still shows 1:2.
- **SBI Card MILES family**: every row notes that trackers report a 1,000 minimum where SBI's terms say 2,000; SBI's value is shown.
- **Axis Atlas availability**: `card_status` in conflicts.json gives Atlas a Reported card note: "Reported closed to new applicants (CardExpress, CardInsider and Live From A Lounge, Dec 2026); Axis has not said so on the pages we read." Its sources and Axis's side (card page still live, no announcement, checked 10 Dec 2026) are listed under the note.
