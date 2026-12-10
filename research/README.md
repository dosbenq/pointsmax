# Research: where the guide's facts come from

Everything the site says about a transfer starts here.

```
research/
  evidence/             raw research, one file per source set (never edited by the build)
    axis.json, kotak.json, sbi-card.json, hdfc.json, icici.json, amex-india.json
                        rows read on each bank's own pages and documents
    reported-*.json     rows from named third-party trackers, for banks that hide their
                        partner table behind a login or publish nothing readable
    conflicts.json      where named sources disagree (each side: source, URL, date, short quote);
                        the build marks rows disputed, adds disputed rows or adds a condition
    other-banks-survey.json
                        banks we looked at but have not researched yet (HSBC, IndusInd, ...)
  build_guide_data.py   turns the evidence into the site's data, with validation
  CURATION_NOTES.md     every judgement call the build makes, and open questions
```

The build writes `src/data/guide/banks/<bank>.json` (cards and transfer rows) and
`src/data/guide/programs.json` (the programme registry: canonical name, short name,
operator, kind, alliance and the spellings seen in sources). The site reads only those
files. Site-side choices that are not research (which cards to show first, guide order)
live in `src/data/guide/site.json`, never in the build output.

## Confidence tiers

Every transfer row carries one of these, and the site labels it accordingly.

| Tier | Meaning | How the site shows it |
| --- | --- | --- |
| `official` | Read on the bank's own page or document, quoted. | Plain fact, with the quote and a link to the bank page. |
| `official_partial` | On the bank's own page, but part of it is unclear (direction of the ratio, an expired offer, two bank pages that disagree). | "Partly confirmed", with the reason in the conditions. |
| `reported` | The bank shows the table only after login (HDFC SmartBuy, Amex India) or publishes nothing readable (ICICI), so the row comes from named trackers, with their dates. | "Reported", in a quieter style, naming the tracker and date. Never ranked above a bank-confirmed row. |
| `disputed` | Sources disagree or the bank's text cannot be read. | "Sources disagree". No headline ratio and no worked example. |

`stale: true` adds "May be out of date" (for example, Amex's Marriott rows come from
expired offer terms). Rows marked `unverified` in the evidence are never published.

## Caps as numbers

Every row's short `cap` text also gets a structured `cap_terms` list (and so does an
announced change's `upcoming`), written by `parse_cap` in the build from explicit
per-phrasing rules (`CAP_RULES`). Each term has `amount`, `unit`, `counts`
(`card_points` or `programme_units`), `period` (`year`, `month`, `transaction`, or
`transaction_or_year` when the source says "per transaction or calendar year"),
`per`, `shared`, `shared_with` and `group`. `null` means no cap is stated; `[]` means
the source says "No maximum". A cap text with a digit that no rule parses fails the
build. The site uses these for worked examples: when a yearly or monthly cap allows
less than the example amount, the example shows what the cap allows.

## Minimums as numbers, and the client bundle

Each row's `min_transfer` text also gets `min_terms` (`points`, `multiple_of`,
`programme_units`, `uncertain`), parsed by explicit rules (`MIN_RULES`); where trackers
disagree the higher figure is kept. A minimum with a digit that no rule parses fails the build.

The build then writes `src/data/guide/client.json`, the only data the browser gets: cards
(with a structured `availability`), programmes, deduplicated cap terms, routes with folded
tiers (confirmed, reported, unconfirmed), minimums, fees, transfer times and announced
changes. It carries no quotes, URLs, source or tracker names, details, conditions, card notes
or bank summaries, and the build fails if its text reads like evidence. See
`docs/V2_FOUNDATION.md`.

## Re-running the build

```
npm run data:build        # python3 -I research/build_guide_data.py
git diff src/data/guide   # should be empty unless you changed evidence or the script
```

The script exits non-zero if validation fails (unknown card, programme not in the
registry, an official row with no ratio, a quote that is not in the evidence, ...).
Run `npm run test -- --run` afterwards: the site's loader validates the files again.

## Adding a bank

1. Research the bank's own pages. Save the rows as `research/evidence/<bank-slug>.json`
   in the same shape as the other bank files (`bank`, `checked_on`, `cards`, `transfers`,
   each transfer with `source_url`, an exact `source_quote` and a `confidence`). Put
   tracker-only rows in `reported-<bank-slug>.json` with `source_name` and `source_date`.
2. In `build_guide_data.py`, add the bank to `BANKS` (its evidence files and source
   name) and `SUMMARIES` (the one-paragraph bank summary), add card display names and
   notes to `CARDS`, and add any new programme spellings to `ALIASES` (or a new
   programme to `PROGRAMS`). Rows to leave out go in `DROPS`, with the reason.
3. Run `npm run data:build` and read the report it prints. Note every judgement call in
   `CURATION_NOTES.md`.
4. Optionally list the bank's flagship cards in `src/data/guide/site.json` so they lead
   the card lists, and add photos for new programmes in `src/lib/guide/images.ts`.
