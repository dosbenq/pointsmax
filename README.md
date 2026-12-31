# PointsMax

See how far your card points can take you. Add the Indian credit cards you hold and your
points, and see the miles and hotel points they become in every airline and hotel
programme, within each bank's limits (yearly and monthly limits, allowances shared by
several partners, minimums, steps), today and after an announced change. The wallet lives
at `/wallet`; it stays in the browser and is shared by link.

No accounts, no valuations of points, no award prices, no affiliate or "apply" links.
The site is static: Next.js prerenders every page and Vercel serves it.

## Pages

| Path | What |
| --- | --- |
| `/` | What PointsMax is, trip first: a headline and one sentence, a start panel ("Start your wallet", or for a returning reader a summary of their own wallet in the same box), how it works in three steps, the ways in (wallet, cards, programmes, compare, news), a labelled worked example (1,00,000 points on HDFC Infinia, from the engine) and the latest news. The top block (`HomeHero`) is self-contained so a trip finder can replace it |
| `/money` | The visitor's own Indian bank statements as one page: found in Gmail or Outlook (read-only) or chosen as PDFs, unlocked by the bank's password rule, read in the browser and kept there. What was kept each month, a daily limit with a year of squares, where it went, what repeats, trips, investments, every payment. `?example=1` shows a made-up year. How it works and how to turn Gmail and Outlook on: [docs/MONEY.md](docs/MONEY.md) |
| `/wallet` | The wallet as an object: the reader's cards (the banks' own images) standing on ledges against a wall in oak, walnut or marble, with "Add a card" in the next empty place; pick a card up for its points field and facts; points on each card; then what the points can become: one row per programme, the most first, a row opens to say what limited it, a Today / From switch when a held card has an announced change, "Copy link". `?w=...` opens a shared wallet read-only with "Make it mine"; empty, it offers a labelled example |
| `/cards` | Every card as its picture, with bank, points currency and reach; bank chips (`?bank=`), search, "Add to wallet" |
| `/cards/<slug>` | The card, "Add to wallet", and one table: where its points go (rate, limit, transfer time) with a points field that fills "You get" |
| `/programs` | Every programme by alliance, other airlines and hotels, with the number of cards |
| `/programs/<slug>` | One table: cards that transfer here, with an "I need [ ] miles" field that fills "Points needed"; the reader's wallet cards first |
| `/compare` | Two or three cards side by side (`?cards=a,b,c`): each card's picture, points field and facts, a short summary (reach, which is better where, what only one reaches, what they add together) and one table of programmes with each card's rate, limit and miles |
| `/news` | What is coming (announced changes to rates, pooling and fees, from the data, soonest first) and what has happened (dated news from `research/evidence/news.json`, newest first). A rate change opens its before-and-after table in place, with a points field that starts from the reader's balance. Items about cards in the reader's wallet come first |
| `/banks`, `/banks/<slug>` | How each bank's transfers work, in sentences computed from the data; its cards and the programmes it reaches. Reached from the cards pages and the footer |
| Search | The header's search control (or "/") finds cards, programmes, banks and news; it loads only when opened |
| `/how-we-check`, `/privacy`, `/terms` | Short footer pages |
| `/api/health` | `{ ok, version }` for the uptime check |
| `/sitemap.xml`, `/robots.txt`, `*/opengraph-image` | Generated from the data |

Redirects (`src/config/redirects.ts`): share links from v3 and v4 (`/?w=...`, and the
older `/?card=...&points=...`) forward to `/wallet` with the query intact (temporary, since
`/` is a page; the before-paint script forwards them too). `/changes` goes to `/news`;
`/guides` and the guides go to `/news` or the page that now answers them (a programme
guide to its programme). `/kit` is gone. Older URLs (`/in/...`, `/us/...`, `/profile`,
`/pricing`, retired v1 guides) still redirect too.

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
                                allowances, allocation, reverse targets, wallet reach; the
                                only place numbers are computed
src/lib/guide/words.ts          what the engine computed, in plain words (limits, minimums,
                                transfer times, what held a transfer back)
src/lib/guide/store/            the wallet store: localStorage, URL sharing, no server
   |
   v
src/app/**                      static pages that prerender their default state and
src/components/**               hydrate small islands
```

Tiers on the page: bank-confirmed rates carry no mark; `official_partial`, `reported` and
stale rows show a quiet **Reported** mark and are never ranked "best" over a confirmed
row; `disputed` rows are **Unconfirmed**: no number at all. Details, and how to add a bank
or an announced change: `research/README.md`. The engine, store and primitives:
`docs/FOUNDATION.md`. Product direction: `docs/DIRECTION.md`.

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
                                # the home page, an empty wallet, a card added by keyboard alone,
                                # points, miles, a second card, open a row, the change switch,
                                # copy the share link and open it in a fresh browser, an old /?w=
                                # link, the returning home page, the card and programme inputs,
                                # compare, news for an Atlas wallet, search by "/" and by click, a
                                # bank page, every removed URL's redirect; fails on
                                # any page error, console error or CSP violation.
                                # E2E_BASE_URL=... runs it against a live site.
npm run build && npm run a11y   # axe-core (WCAG 2.1 AA) on every route type at both widths,
                                # plus focus visibility, reduced motion and live regions
npm run build && npm run perf   # per route on a throttled phone (4x CPU, 1.6 Mbps, 150 ms):
                                # JS by load and in all, HTML, LCP, blocking time, hydration, CLS
```

## Repo map

```text
src/app/                  pages, metadata routes (sitemap, robots, icons, Open Graph images), /api/health
src/components/home/      the home page's start panel (HomeStart) and top block (HomeHero)
src/components/money/     the money page; src/lib/money/ finds, unlocks, reads and adds up statements
src/components/wallet/    the wallet: WalletPage, Shelf (the object) and its materials, InHand,
                          Picker, PointsField, Results, facts.ts (cardReach, walletSummary)
src/components/cards/     cards index and the card page's table
src/components/programs/  the programme page's table
src/components/compare/   the compare page and its model (compareCards, cardFacts)
src/components/news/      the news feed (model.ts), the news file's loader (data.ts, server only),
                          announced changes (changes.ts) and the before-and-after table
src/components/banks/     what a bank page says (bankHowItWorks), the onward-links line
src/components/search/    the header's search control, the dialog and its index
src/components/ui/        CardFace (the card picture), CardPic, Emblem, AddToWallet, StatusMark,
                          Toast, LiveRegion, view transitions
src/components/shell/     header and footer
src/lib/guide/calc/       the calculation engine
src/lib/guide/words.ts    engine results in plain words
src/lib/guide/store/      the wallet store, share URLs, the before-paint script
src/lib/guide/            client-data.ts (the bundle, indexed), load.ts/model.ts (full data, tests only)
src/lib/seo/              page metadata, Open Graph images, structured data (JSON-LD)
src/lib/monitoring/       error reporting (Sentry, loaded after the page is interactive)
src/config/               site settings, analytics, security headers and CSP, redirects
src/styles/               design tokens and the shared patterns
research/                 evidence and the data build
scripts/                  smoke test, e2e journey, a11y, perf, quality gates, emblem and card-art generators
```

## Deploy

Vercel builds `main` with `npm run build`; there is no database, server state or
migration. Environment variables (all optional; see `.env.local.example`):

| Variable | What |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Canonical origin for canonical URLs, the sitemap and Open Graph; defaults to the Vercel production domain |
| `NEXT_PUBLIC_SENTRY_DSN` | Error reports; empty means no Sentry code is loaded at all |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google OAuth client for "Connect Gmail" on `/money`; without it there is no Gmail button |
| `NEXT_PUBLIC_MICROSOFT_CLIENT_ID` | Microsoft app for "Connect Outlook" on `/money`; without it there is no Outlook button |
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
