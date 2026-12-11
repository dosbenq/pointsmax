# Research: where the site's facts come from

Everything the site says about a transfer starts here. The evidence stays in the
repository and is never shown on a page; the interface shows answers and a one-word
status where a rate is not confirmed by the bank.

```
research/
  evidence/                 raw research, never edited by the build
    axis.json, kotak.json, sbi-card.json, hdfc.json, icici.json, amex-india.json
                            rows read on each bank's own pages and documents
    reported-<bank>.json    rows from named third-party trackers, for banks that hide their
                            partner table behind a login or publish nothing readable
    conflicts.json          where named sources disagree (each side: source, URL, date, quote);
                            the build marks rows disputed, adds disputed rows or adds a condition
    axis-upcoming-changes.json
                            Axis's notices of rate, cap, fee and pooling changes from 2027
    other-banks-survey.json banks looked at but not researched yet (HSBC, IndusInd, ...)
  build_guide_data.py       turns the evidence into the site's data, with validation
  test_build_guide_data.py  unit tests for the build's rules (also run by `npm run test`)
  CURATION_NOTES.md         every judgement call the build makes, and open questions
```

## What the build writes

`npm run data:build` (`python3 -I research/build_guide_data.py`, standard library only):

| File | What | Who reads it |
| --- | --- | --- |
| `src/data/guide/banks/<bank>.json` | cards and transfer rows with their evidence (quotes, sources, dates, conditions), announced changes, card notices | server code only (`src/lib/guide/load.ts`, tests) |
| `src/data/guide/programs.json` | the programme registry: name, short name, operator, kind, alliance, spellings seen in sources | server code only |
| `src/data/guide/client.json` | **the only data the browser gets**: cards, programmes, banks, deduplicated cap terms, routes with folded tiers, structured minimums, fees, transfer times, announced changes, dated notices | `src/lib/guide/client-data.ts` and the engine |
| `src/data/guide/client-keys.json` | just the card and programme slugs of `client.json` (about 2 KB) | the wallet store checks cards against it, so pages with only an "Add to wallet" button skip the bundle |

Site-side choices that are not research (which cards lead, bank order) live in
`src/data/guide/site.json`, never in the build output.

Order of work in `main()`: read and curate each bank's evidence, apply `conflicts.json`,
read Axis's partner groups, attach announced changes, parse caps and minimums into numbers,
build the client bundle, **validate everything, and only then write**. A failed validation
prints every problem and writes nothing, so `src/data` always holds the last valid build.
The build is deterministic: running it twice, or on a clean checkout, changes nothing
(`npm run data:check`, run in CI, fails on any difference).

## Card facts (fees, earning, eligibility, perks)

`evidence/card-facts/<bank>.json` holds, for every card, its fees, earn rates, milestones,
eligibility and perks, each block with its own source and `confidence` (`official`,
`reported`, `unconfirmed`). `card_facts.py` (called once from `main()`) validates them
(unknown slugs, a non-null block without a source, amounts that are not whole rupees, an
earn rate without `per_rupees`, a milestone period with no rule), adds the full record with
its sources to each bank file as `card_facts`, and writes `src/data/guide/card-facts.json`:
display fields only, tiers folded like transfers (`official` -> confirmed, `reported` ->
reported, `unconfirmed` -> no figures). Free text passes `reader_text()` (research asides in
brackets dropped); text that still reads like research, or repeats a source's words, fails
the build until `DISPLAY` gives our own wording. Every other judgement (`DIRECT_EARN`,
`WAIVER_NOTE`, `ELIGIBILITY_NOTE`, `CAUTIONS`, ...) is a table in that file, checked against
the evidence with `backed_by`. Pages read `card-facts.json` on the server; the rating and the
yearly picture are computed in `src/lib/guide/calc/review.ts` and `rating.ts`.

## Confidence tiers

Every transfer row carries one of these. The client bundle folds them into what the
interface shows.

| Evidence tier | Meaning | In the client bundle and on the page |
| --- | --- | --- |
| `official` | Read on the bank's own page or document, quoted. | `confirmed`: no mark at all. |
| `official_partial` | On the bank's own page, but part of it is unclear (direction of the ratio, an expired offer, two bank pages that disagree). | `reported`: a quiet "Reported" mark. |
| `reported` | The bank shows the table only after login (HDFC SmartBuy, Amex India) or publishes nothing readable (ICICI), so the row comes from named trackers. | `reported`. Never ranked "best" over a confirmed row at the same rate. |
| `disputed` | Sources disagree or the bank's text cannot be read. | `unconfirmed`: no ratio, no caps, no numbers; one neutral line. |

`stale: true` (for example Amex's Marriott rows, from expired offer terms) folds to
`reported`. Rows marked `unverified` in the evidence are never published.

## Caps and minimums as numbers

Every row's short `cap` text also gets a structured `cap_terms` list (and so does an
announced change's `upcoming`), written by `parse_cap` from explicit per-phrasing rules
(`CAP_RULES`). Each term has `amount`, `unit`, `counts` (`card_points` or
`programme_units`), `period` (`year`, `month`, `transaction`, or `transaction_or_year`
when the source says "per transaction or calendar year", read as yearly), `per`,
`shared`, `shared_with` and `group`. `null` means no cap is stated; `[]` means the source
says "No maximum". A cap text with a digit that no rule parses fails the build.

Each row's `min_transfer` text also gets `min_terms` (`points`, `multiple_of`,
`programme_units`, `uncertain`), parsed by `MIN_RULES`; where trackers disagree the higher
figure is kept. A minimum with a digit that no rule parses fails the build.

## What keeps evidence out of the browser

- `build_client` copies only structured fields and short fee/time text into
  `client.json`; `CLIENT_BANNED` fails the build if that text names a tracker, a source,
  a URL or the words source/evidence/quote.
- `src/lib/guide/client-data.test.ts` compares the bundle with the full data and scans it
  for every evidence token (`scripts/evidence-tokens.mjs`: quotes, URLs, source and
  tracker names).
- `npm run smoke:http` scans every page's HTML and every script under `.next/static` for
  the same tokens.

## Re-running the build

```
npm run data:build        # writes src/data/guide only if validation passes
npm run data:check        # the same, then fails if anything in src/data changed
npm run test -- --run     # the loader, the bundle and the engine check the result again
```

## Adding a bank

1. Research the bank's own pages. Save the rows as `research/evidence/<bank>.json` in
   the shape of the other bank files (`bank`, `checked_on`, `cards`, `transfers`, each
   transfer with `source_url`, an exact `source_quote` and a `confidence`). Put
   tracker-only rows in `reported-<bank>.json` with `source_name` and `source_date`.
2. In `build_guide_data.py`:
   - `BANKS`: the bank's evidence files and its source name;
   - `SUMMARIES`: a one-paragraph summary (server-side only; not in the client bundle);
   - `CARDS`: each card's display name, points name and notes;
   - `CURATORS` (after the `*_curate` functions): a function per evidence
     file that turns a raw row into a site row (copy the closest existing one);
   - `ALIASES` for new programme spellings, or `PROGRAMS` for a new programme;
   - `DROPS` for rows to leave out, each with the reason;
   - `CAP_RULES` / `MIN_RULES` if its caps or minimums are phrased in a new way.
3. Run `npm run data:build` and read the report it prints. Note every judgement call in
   `CURATION_NOTES.md`.
4. Optionally list its flagship cards in `src/data/guide/site.json` (`featured_cards`,
   `bank_order`). Card art (`public/card-art/<slug>.svg`) is generated from
   `src/components/guide/cardArt.json` by `node scripts/card-art/generate.mjs`.
5. `npm run test -- --run`, `npm run build`, `npm run smoke:http`.

## Adding an announced change

1. Save the bank's notice as `research/evidence/<bank>-upcoming-changes.json`
   (`checked_on`, and `changes`: each with `effective`, `card_slugs`, `scope`,
   `old_ratio`, `new_ratio`, `other`, `confidence`, `source_name`, `source_url`,
   `source_quote`), or add it to that file if it exists.
2. Add one entry to `ANNOUNCED_CHANGES` in `build_guide_data.py`: the bank, the
   evidence file, the change's index in it, an id (`<card>-<year>[-group-x]`), the
   partner group (or `None`), the old and new ratio, and the new yearly cap text or
   `None` when the notice keeps today's caps (the evidence's `other` must then say the
   limits are not changed). The build attaches the new rate to the rows the notice
   clearly covers (same cards, same group, at the old ratio) and gives every other row of
   those cards a note and no number after the date, so the site never guesses.
3. Fee, pooling or wording notices go in `CARD_NOTICES`, each with `backed_by`: text that
   must appear in the evidence file.
4. `npm run data:build`. The engine, the change notice on the home page and the card page,
   and their "Today / From" switches pick the change up from `client.json`; nothing in the
   interface is edited by hand.
