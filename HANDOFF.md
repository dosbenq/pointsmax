# PointsMax handoff (10 Dec 2026)

Where the project stands, so the next session can start without the earlier
conversations. How to run, test and deploy is in `README.md`; the product direction is
`docs/DIRECTION.md`; the engine, store and primitives are in `docs/FOUNDATION.md`; the
data pipeline is in `research/README.md`.

## What changed in v5 (11 Dec 2026)

The owner found the wallet-as-home confusing ("those aren't really my cards") and asked
for a home page that explains the site, the wallet object back, News instead of Changes,
and no Guides. So: `/` says what PointsMax is, trip first, and lets the visitor choose
where to start (a returning reader sees their own wallet's summary in the same box);
`/wallet` is the wallet as an object (cards on ledges in oak, walnut or marble, pick one
up for its points and facts) with the results under it; `/news` merges announced changes
with dated news compiled in `research/evidence/news.json`; the guides are gone (their
URLs redirect). Header: Wallet, Cards, Programmes, Compare, News. Next round: a trip
finder replaces the home page's top block (`HomeHero`), and a map.

## What the site was before v5 (v3, v4)

One job: add the cards you hold and your points, and see the miles they become. The
wallet is the home page: common cards to tap, a points field per card, then one row per
programme with the miles the cards get there within every limit (the most first); a row
opens to say what held it back. A change notice with a Today / From switch appears when a
held card has an announced rate change. The wallet stays in the browser and is shared by
link. Besides the home page there are the cards index and card pages, the programmes
index and programme pages (one table and one input each), three short footer pages, and
(back in v4) Compare, Changes, Banks, Guides and a search control in the header, each
rebuilt in the plain look with one job (see `docs/DIRECTION.md`).
Data: 6 banks, 56 cards, 36 programmes, rates checked 10 Dec 2026.

v3 removed `/wallet`, `/compare`, `/banks`, `/changes`, `/guides` and `/kit` (old
`/wallet?w=` share links open on the home page). After using v3 the owner asked for the
other pages back, so v4 restores Compare, Changes, Banks, Guides and search, without the
v2 look and without touching the home page. v3 also removed the
dark "Night" surface and its art (dusk sky, card backs, wallet materials, photos), goals,
insights, suggestions, the departures board and boarding passes, and every component,
style, asset and test that only they used.

## Decisions

- **Evidence off the pages.** Quotes, sources, trackers and research notes stay in
  `research/` and the server-side bank files. The browser gets `client.json` only. Pages
  show a site-level "Rates checked" date and a one-word mark where the bank has not
  confirmed a rate: **Reported**, or **Unconfirmed** (no number at all).
- **Correctness is the feature.** Every number comes from one engine
  (`src/lib/guide/calc/`): caps, shared group allowances, per-period limits, minimums and
  steps, announced ratios. A partner an announced change does not clearly cover gets no
  number after the date. Reported rates never rank above confirmed ones.
- **No accounts, no server.** The wallet lives in `localStorage` and in the share URL.
  The only API route is `/api/health`.
- **No valuations or award prices.** No rupee "worth" of points, no award charts, no seat
  availability, no affiliate or apply links.
- **Static site.** Every page is prerendered and hydrates small islands. The home page is
  prerendered empty; a before-paint script keeps returning and shared-link readers from
  seeing the empty state flash. CSS is inlined per page; Sentry and PostHog load after the
  page is interactive.
- **Search engines.** The sitemap lists bare paths from the same lists the pages are
  built from. A shared wallet (`/?w=`) and a filtered index (`/cards?bank=`) are the same
  static page with a canonical to the bare path. Every route type has a generated Open
  Graph image on Paper; detail pages carry BreadcrumbList JSON-LD, the indexes ItemList.

## Deliberately not built

- Rupee valuations, award prices, award charts, live seat availability (Seats.aero's terms
  need a commercial agreement; Air India's site refuses server requests).
- Accounts, server-side saved wallets, alerts, paid plans.
- A personalised Open Graph image for a shared wallet: the site is static, so a shared
  link previews with the home page's image.
- The yearly "State of Indian card transfers" report (a later piece, from the change
  timeline).

## Known rough edges (next pass)

- The card pictures are being replaced with the banks' own card images by separate work
  (`src/components/ui/CardFace.tsx`, `public/cards/**`). Every page prints the card's name
  beside its picture, so nothing depends on text inside the image. The card Open Graph
  images still draw `public/card-art/<slug>.svg`.
- News: `research/evidence/news.json` is compiled by hand from the card research notes;
  add items as the research finds dated facts (date, headline, one to three sentences in
  our words, cards, programmes, source). The loader rejects an item without a date or a
  source. Items dated after the build sit under "Coming up" until the next build.
- The wallet object: the walls are baked by `scripts/art/wallet-walls.mjs`; the ledges,
  rails and shadows are CSS (`src/components/wallet/shelf.css`). Some bank images are
  small (Axis's are 244 px wide) and look soft on a large phone screen. Leather was tried
  and cut: in the light identity it read as a flat dark slab.
- `src/components/wallet/home.css` is an empty file kept because the compare page
  imported it for the picker; the picker now imports its own `picker.css`.
- The card and programme tables repeat long limit text ("30,000 EDGE Miles a year, shared
  by all Group A partners") on many rows; a grouped layout could say it once.
- The results list shows the combined figure for each programme as if all the points
  went there; splitting points across several programmes (`allocateWallet` exists in the
  engine) has no interface.
- No screen-reader pass (VoiceOver, TalkBack) and no real-device touch test yet. The
  automated audit (`npm run a11y`) reports no serious findings.

## Open data questions

Tracked, with the reasoning, in `research/CURATION_NOTES.md` ("Open questions for the
owner"): HDFC Superia's ratio, SBI's ratio direction and Orchid, Axis's "other eligible
cards" column, preferred programme display names, Diners Club Black Metal and BizBlack
rows, Amex rows to re-check after the 15 Nov 2026 per-card change, and HDFC's fee waiver
on SmartBuy transfers.

## Waiting on the owner (by hand; nothing in the code needs these)

- **Sentry**: set `NEXT_PUBLIC_SENTRY_DSN` (and `SENTRY_ORG`, `SENTRY_PROJECT`,
  `SENTRY_AUTH_TOKEN` for readable stack traces) on Vercel if not already set. Without
  a DSN no Sentry code reaches the browser. In Sentry's project settings, performance
  monitoring can be left off: nothing sends traces any more.
- **PostHog**: in the project settings, leave session recording, surveys, heatmaps and
  web-vitals off; the site disables them in code as well. Analytics is about 130 KB
  gzipped of deferred JavaScript; the slim PostHog build without click autocapture would
  be about 55 KB, if click data is not needed (and the privacy page would then say less).
- **Vercel environment variables to delete** (left from the old app): `DATABASE_URL`,
  `POSTGRES_URL` (and the other `POSTGRES_*`/`PG*` variables the Neon integration added),
  `DATABASE_POOL_MAX`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `BETTER_AUTH_SECRET`,
  `BETTER_AUTH_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRO_PRICE_ID`,
  `STRIPE_PRO_PRICE_ID_INR`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`,
  `PRO_CHECKOUT_ENABLED`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CRON_SECRET`,
  `ALERTS_TOKEN_SECRET`, `CORS_ALLOWED_ORIGINS`, `HEALTHCHECK_SECRET`,
  `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SEATS_AERO_API_KEY`,
  `GEMINI_API_KEY` (and any `GEMINI_*`, `ANTHROPIC_API_KEY`, `SERPAPI_KEY`),
  `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `ADMIN_EMAIL`, `SENTRY_DSN` (the server uses
  `NEXT_PUBLIC_SENTRY_DSN`), and any `NEXT_PUBLIC_SUPABASE_*` / `SUPABASE_SERVICE_ROLE_KEY`.
- **Services to close:** the Neon database (export first if you want the old user data),
  the Google OAuth client, the Stripe products, prices and webhook endpoint, the Resend
  domain and API key, the Inngest app, the Upstash Redis database, the Seats.aero key, the
  Gemini key, and the Supabase project.

## Removed along the way

December 2026 (v1 cleanup): sign-in, the database, Stripe, email alerts, background jobs,
the AI features, award search, the browser extension, the US catalogue, airports data.
v2 cleanup: the v1 guide components, the v1 model's presentation helpers, the v1 photo
library, unlinked art outputs, and Sentry's tracing in the browser.
v5: the Guides pages and their content, the Changes page (its model and table moved to
`src/components/news/`), the leather wallet material.
v3 (the wallet as home): the compare, banks, changes, guides and kit pages; the guide
content files; the art library (dusk sky, card backs, wallet materials and textures,
photos, flight art, the departures board, pass ornaments) and its generators except the
programme emblems; the v2 home, wallet, compare, changes, guides and search components;
most primitives (CardObject, CardDeck, CardStack, BoardingPass, CapMeter, NumberRoll,
charts, editorial blocks); the Night surface and its tokens; `tailwind-merge` and `clsx`.
