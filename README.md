# PointsMax

An independent guide to what Indian credit card points can be transferred to:
which airline and hotel programmes each card reaches, at what rate, with what
caps and conditions. Every number links to the page it came from and carries
the date it was checked. No accounts, no payments, no affiliate links, nothing
sponsored.

The site is fully static: Next.js (App Router) builds every page from JSON at
build time and Vercel serves it. The only runtime pieces are `/api/health` for
uptime checks, PostHog analytics (proxied through `/ingest`) and Sentry error
reports.

## Pages

| Path | What |
|---|---|
| `/` | Home: lead guide, browse by card and by programme, how we check |
| `/guides`, `/guides/<slug>` | Guides, each answering one question with ranked, sourced picks |
| `/cards`, `/cards/<slug>` | Every card and where its points go |
| `/programs`, `/programs/<slug>` | Every airline and hotel programme and which cards reach it |
| `/privacy`, `/terms` | Plain-language privacy notice and terms |
| `/api/health` | `{ ok, version }` for the uptime check |
| `/sitemap.xml`, `/robots.txt` | Generated from the same data |

Old URLs from the previous app (`/in/...`, `/us/...`, `/profile`, `/pricing`,
...) redirect permanently to the closest page (`src/config/redirects.ts`).

## How the data flows

```text
research/            evidence: what each bank's page says, with quotes and dates
   |  npm run data:build   (checks the evidence and writes the JSON below)
   v
src/data/guide/
  banks/<bank>.json  cards and their transfers, one file per bank
  guides/<slug>.json guides: intro, ranked picks (card + programme), outro
   |  src/lib/guide/load.ts + model.ts (validate, join, sort; fail the build on bad data)
   v
src/app/**/page.tsx  static pages, rendered with src/components/guide/*
```

Each transfer has one of four confidence tiers, and the pages show them
differently:

- `official`: on the bank's own page; shown as fact, with the quote.
- `official_partial`: on the bank's own page, some conditions unclear; tagged
  "Partly confirmed".
- `reported`: the bank shows it only after login, so named third-party trackers
  are cited; tagged "Reported".
- `disputed`: sources disagree; shown as "Sources disagree", never with a single
  ratio.

`unverified` rows are never shown. Facts only: no estimated award prices,
cents-per-point or seat availability. Open questions about the data live in
`research/CURATION_NOTES.md`.

Records marked `"sample": true` are layout fixtures. While any are loaded, every
page shows a "Layout preview" ribbon and sample pages are kept out of search
results.

### Add a bank

1. Gather the evidence under `research/` (the bank's own pages, quoted and dated).
2. Run `npm run data:build`, or write `src/data/guide/banks/<bank>.json` by
   hand following `src/lib/guide/types.ts` (`BankFile`).
3. Optional card art: `public/card-art/<card-slug>.svg` is picked up
   automatically.
4. `npm run test -- --run` (the loader tests reject bad files) and `npm run build`.

### Add a guide

1. Write `src/data/guide/guides/<slug>.json` (`GuideFile` in
   `src/lib/guide/types.ts`): title, dek, category, a photo key from
   `src/lib/guide/images.ts`, intro paragraphs and picks. Each pick names a
   card slug and a programme slug that already have a transfer.
2. Build. The guide gets its own page, joins `/guides` and the sitemap.

## Local development

Requires Node 26.

```bash
npm ci
cp .env.local.example .env.local   # optional: every variable has a safe default
npm run dev                        # http://localhost:3000
```

Checks (CI runs the same; see `.github/workflows/ci.yml`):

```bash
npm run lint
npx tsc --noEmit
npm run test -- --run
npm run build
npm run smoke:http        # starts the built app and checks every page over HTTP
npm run quality:gates     # no new `any`; URLs in src/ only under src/config/
npm audit --omit=dev
```

## Repo map

```text
src/app/                 pages, metadata routes (sitemap, robots, icons, OG image), /api/health
src/components/guide/    the guide's design system (GuideShell, cards, transfer rows, ...)
src/components/LegalPage.tsx   layout for privacy and terms
src/lib/guide/           data loader and model
src/data/guide/          bank and guide JSON
src/config/              site settings, PostHog, security headers (the only CSP), redirects
research/                evidence behind the data
scripts/                 smoke test and quality gates
```

## Deploy

Vercel builds `main` with `npm run build`; there is no database or migration
step. Environment variables (all optional) are listed in `.env.local.example`:
`NEXT_PUBLIC_APP_URL` (canonical origin; defaults to the Vercel production
domain), `NEXT_PUBLIC_SENTRY_DSN` and the `SENTRY_*` source-map settings, and
`NEXT_PUBLIC_POSTHOG_KEY` / `NEXT_PUBLIC_POSTHOG_HOST`. The uptime workflow
checks `/` and `/api/health` hourly (`vars.APP_URL` sets the site).
