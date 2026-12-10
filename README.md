# PointsMax

An instrument for Indian credit card points: pick your card, enter your points and see
what they become in every airline and hotel programme the card reaches, within the
bank's real caps and shared allowances, today and after an announced change. A Wallet
holds several cards (kept in the browser, shared by link) and reads what they reach
together. Card, programme, bank, compare, changes and guide pages are the same
calculation seen from another side.

No accounts, no valuations of points, no award prices, no affiliate or "apply" links.
The site is static: Next.js prerenders every page and Vercel serves it.

## Pages

| Path | What |
| --- | --- |
| `/` | The instrument: card, balance, today or after a change, every destination as a departures board and boarding pass; then the wallet invitation, what is changing, walls of cards and programmes, guides |
| `/wallet` | The Wallet: your cards in a material you choose, "your wallet, read", stats and charts, combined reach within caps, goals, suggestions; `?w=...` is a read-only shared wallet |
| `/cards`, `/cards/<slug>` | Every card; a card's routes driven by a balance, cap meters, the today/after switch, cards with similar reach |
| `/banks`, `/banks/<slug>` | Every bank and its cards, with computed stats |
| `/programs`, `/programs/<slug>` | Every programme; "reach a target": the cards that get N miles there, ranked, within caps |
| `/compare` | Two or three cards side by side (`?cards=a,b`) |
| `/changes` | Announced changes with before and after, and a countdown |
| `/guides`, `/guides/<slug>` | Short answers with live widgets; every number is filled from the data |
| `/how-we-check` | What Confirmed, Reported and Unconfirmed mean; when rates were checked |
| `/privacy`, `/terms` | Plain-language notices |
| `/kit` | Internal: every primitive in its states (noindex, not in the sitemap) |
| `/api/health` | `{ ok, version }` for the uptime check |
| `/sitemap.xml`, `/robots.txt`, `*/opengraph-image` | Generated from the data |

Old URLs (`/in/...`, `/us/...`, `/profile`, `/pricing`, retired guides) redirect
permanently to the closest page (`src/config/redirects.ts`).

## How the data flows

```text
research/evidence/*.json        what each bank's pages say, quoted and dated (never shown)
   |  npm run data:build         research/build_guide_data.py: curate, resolve conflicts,
   |                             parse caps and minimums, validate, then write
   v
src/data/guide/banks/*.json     full rows with evidence     -> server code and tests only
src/data/guide/programs.json    programme registry          -> server code and tests only
src/data/guide/client.json      the slim bundle: answers, folded tiers, structured caps,
                                minimums, announced changes; no quotes, URLs or sources
src/data/guide/client-keys.json card and programme slugs (the wallet store's check)
   |
   v
src/lib/guide/calc/             the engine (pure, tested): transfer within caps and shared
                                allowances, allocation, reverse targets, wallet reach, goals,
                                wording; the only place numbers are computed
src/lib/guide/store/            the wallet store: localStorage, URL sharing, no server
   |
   v
src/app/**                      static pages that prerender a real default (an example
src/components/**               balance, labelled) and hydrate small islands
```

Tiers on the page: bank-confirmed rates carry no mark; `official_partial`, `reported` and
stale rows show a quiet **Reported** mark and are never ranked "best" over a confirmed
row; `disputed` rows are **Unconfirmed**: no number at all. Details, and how to add a bank
or an announced change: `research/README.md`. The engine and primitives:
`docs/V2_FOUNDATION.md`. Product direction: `docs/V2_DIRECTION.md`.

## Run it

Requires Node 26 and Python 3 (standard library only, for the data build).

```bash
npm ci
cp .env.local.example .env.local   # optional: every variable has a safe default
npm run dev                        # http://localhost:3000
```

## Checks

CI (`.github/workflows/ci.yml`) runs all of these on every pull request and push to `main`:

```bash
npm audit --omit=dev --audit-level=high   # fails on high or critical advisories
npm run lint                              # ESLint, no warnings allowed
npm run typecheck                         # the app and the tests
npm run data:check                        # the data build reproduces src/data exactly
npm run test -- --run                     # Vitest: engine, data, store, components (~7 s)
npm run build
npm run smoke:http                        # every sitemap page over HTTP: one <h1>, title,
                                          # canonical, og:image, valid JSON-LD, no evidence in
                                          # HTML or scripts; redirects, 404s, headers, caching
npm run quality:gates                     # no new `any`; URLs in src/ only under src/config/
```

Local only (need Playwright with Chromium, which is not a project dependency: install it
globally with `npm i -g playwright && npx playwright install chromium`, or set `NODE_PATH`):

```bash
npm run build && npm run e2e    # the main journey in a browser at phone and desktop widths:
                                # home, change card and balance, add to wallet, a goal, the
                                # share link in a fresh browser, card allocation, programme
                                # target, compare; fails on any page error, console error or
                                # CSP violation. E2E_BASE_URL=... runs it against a live site.
npm run build && npm run a11y   # axe-core (WCAG 2.1 AA) on every route type at both widths,
                                # plus focus visibility, reduced motion and live regions
npm run build && npm run perf   # per route on a throttled phone (4x CPU, 1.6 Mbps, 150 ms):
                                # JS by load and in all, HTML, LCP, blocking time, hydration, CLS
```

## Repo map

```text
src/app/                  pages, metadata routes (sitemap, robots, icons, Open Graph images), /api/health
src/components/ui/        primitives (CardObject, CardDeck, BoardingPass, CapMeter, NumberRoll, ...)
src/components/<feature>/ home, wallet, cards, programs, compare, changes, guides, search, shell
src/components/guide/art/ the art library (card backs, programme marks, wallet materials, dusk sky, ...)
src/lib/guide/calc/       the calculation engine
src/lib/guide/store/      the wallet store and share URLs
src/lib/guide/            client-data.ts (the bundle, indexed), load.ts/model.ts (server-side full data)
src/lib/seo/              Open Graph images, structured data (JSON-LD)
src/lib/monitoring/       error reporting (Sentry, loaded after the page is interactive)
src/config/               site settings, analytics, security headers and CSP, redirects
src/styles/               design tokens
research/                 evidence and the data build
scripts/                  smoke test, e2e journey, perf, quality gates, art generators
```

## Deploy

Vercel builds `main` with `npm run build`; there is no database, server state or
migration. Environment variables (all optional; see `.env.local.example`):

| Variable | What |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Canonical origin for canonical URLs, the sitemap and Open Graph; defaults to the Vercel production domain |
| `NEXT_PUBLIC_SENTRY_DSN` | Error reports; empty means no Sentry code is loaded at all |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Source-map upload at build time |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` | Analytics; the production key is built in, `off` disables it |

The uptime workflow checks `/` and `/api/health` hourly (`vars.APP_URL` sets the site).

## Third-party code in the browser

Both start after the page has loaded and the browser is idle, as their own chunks, so
neither is on the critical path:

- **Sentry**: errors only (no tracing, replay or sessions); uncaught errors before it loads
  are queued and sent once it does (`src/lib/monitoring/`).
- **PostHog**: anonymous page views, page leaves and clicks, through `/ingest` on our own
  domain; surveys, heatmaps, recording, flags and web-vitals capture are off.

The Content-Security-Policy (`src/config/security-headers.ts`) allows scripts from the site
only. It keeps `'unsafe-inline'` for scripts because Next.js streams each page's data as
inline scripts that differ per page; the reasoning is written beside the policy.
