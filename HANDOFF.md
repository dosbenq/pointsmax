# PointsMax handoff (10 Dec 2026)

Where the project stands, so the next session can start without the earlier
conversations. How to run, test and deploy is in `README.md`; the product direction is
`docs/V2_DIRECTION.md`; the engine, store and primitives are in `docs/V2_FOUNDATION.md`;
the data pipeline is in `research/README.md`.

## What the site is now (v2)

An instrument, not a magazine: the home page is a live tool that turns a card and a
balance into what arrives in every airline and hotel programme, within real caps and
shared allowances, today and after announced changes. The Wallet holds several cards in
the browser and reads what they reach together, with goals and a shareable link. Card,
bank, programme, compare, changes and guide pages are the same engine seen from another
side. Data: 6 banks, 56 cards, 36 programmes, rates checked 10 Dec 2026.

## Decisions

- **Evidence off the pages.** Quotes, sources, trackers and research notes stay in
  `research/` and the server-side bank files. The browser gets `client.json` only. Pages
  show a site-level "Rates checked" date and a one-word mark where the bank has not
  confirmed a rate: **Reported**, or **Unconfirmed** (no number at all).
- **Correctness is the feature.** Every number comes from one engine
  (`src/lib/guide/calc/`): caps, shared group allowances, per-period limits, minimums and
  steps, announced ratios. A partner an announced change does not clearly cover gets no
  number after the date. Reported rates never win "best" over confirmed ones.
- **No accounts, no server.** The wallet lives in `localStorage` and in the share URL.
  The only API route is `/api/health`.
- **No valuations or award prices.** No rupee "worth" of points, no award charts, no seat
  availability, no affiliate or apply links. Suggestions are about reach, not advice to
  apply, and never name a card reported closed to new applicants.
- **Static site.** Every page is prerendered with a real default (an example balance,
  labelled as one) and hydrates small islands. CSS is inlined per page; Sentry and PostHog
  load after the page is interactive.
- **Search engines.** The sitemap lists bare paths from the same lists the pages are
  built from. States in a query string (`/wallet?w=`, `/compare?cards=`, `/?card=`) are
  the same static page with a canonical to the bare path. `/kit` is noindex. Every route
  type has a generated Open Graph image; detail pages carry BreadcrumbList JSON-LD.

## Deliberately not built

- Rupee valuations, award prices, award charts, live seat availability (Seats.aero's terms
  need a commercial agreement; Air India's site refuses server requests).
- Accounts, server-side saved wallets, alerts, paid plans.
- A personalised Open Graph image for a shared wallet: the site is static, so a shared
  link previews with the generic wallet image.
- The yearly "State of Indian card transfers" report (a later piece, from the change
  timeline).

## Known rough edges (next pass)

- Route rows (home board, card routes, programme table, compare, guides) and the two
  filter sheets (cards index, programme wall) look related but are separate components.
  One `RouteRow` family and one `FilterSheet` in `src/components/ui` would finish the job.
- Two large countdown designs (home, `/changes`).
- Programme emblems ship as inline JS (`marks.generated.ts`, about 78 KB parsed) on every
  page that draws one in a client component; the `/art/marks/*.svg` files could be used.
- `tailwind-merge` (26 KB parsed) rides on every page through `src/components/guide/cn.ts`.
- Home loads card-back art before any card is turned over; the wallet loads all five
  material textures for its swatches.
- No screen-reader pass (VoiceOver, TalkBack) and no real-device touch test yet. The
  automated audit (`npm run a11y`) reports no serious findings.

## Open data questions

Tracked, with the reasoning, in `research/CURATION_NOTES.md` ("Open questions for the
owner"): HDFC Superia's ratio, SBI's ratio direction and Orchid, Axis's "other eligible
cards" column, preferred programme display names, Diners Club Black Metal and BizBlack
rows, Amex rows to re-check after the 15 Nov 2026 per-card change, and HDFC's fee waiver
on SmartBuy transfers.

## Waiting on the owner (by hand; nothing in the code needs these)

- **Privacy page wording.** It says Sentry sends "timing data for one in ten page loads".
  The browser no longer sends any timing data (errors only), so that sentence should go.
  The page is owned by the pages work; the change is one sentence.
- **Photo credits.** `scripts/art/sources/photos/credits.json` lists the 11 Unsplash
  photos the art library grades. Photographer names and unsplash.com/photos pages could
  not be read from the build machine; fill them in before launch.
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
library (6.5 MB under `public/images/guide`; the 11 graded sources moved to
`scripts/art/sources/photos`), unlinked art outputs, and Sentry's tracing in the browser.
