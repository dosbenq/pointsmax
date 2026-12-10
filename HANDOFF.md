# PointsMax handoff (10 Dec 2026)

Where the project stands, so the next session can start without the earlier
conversations. How to run and change things is in `README.md`.

## What the site is

A static, India-only guide to transferring credit card points to airline and
hotel programmes: home, guides, cards, programmes, privacy, terms. Pages are
built from JSON in `src/data/guide/`; the evidence behind that JSON is in
`research/`. Analytics: PostHog (anonymous, no session recording). Errors:
Sentry. Hosting: Vercel.

## Decisions

- **Guide first.** Answer questions with sourced pages before building tools.
- **India only.** The US edition and its data are gone; old `/us` and `/in`
  URLs redirect to the guide.
- **Static.** No accounts, database, payments, email or background jobs. The
  only API route is `/api/health`.
- **Four confidence tiers** for every transfer: `official`, `official_partial`
  ("Partly confirmed"), `reported` (named trackers, when the bank shows it only
  after login) and `disputed` ("Sources disagree", never a single ratio).
  `unverified` is never shown.
- **Facts only.** No estimated award prices, cents-per-point, seat counts or
  bonuses we have not seen on a source. Every number has a source link and a
  checked-on date.
- **Independent.** No affiliate links, no sponsored placements.

## Deliberately not built yet

- The "what can my points book?" tool (points + trip in, options out). The old
  version was removed; a rebuild should read the same `src/data/guide/` JSON.
- Award charts and award prices.
- Live seat availability (Seats.aero's API terms need a commercial agreement;
  Air India's site refuses server requests).
- Accounts, saved wallets, alerts, paid plans.

## Open data questions

Tracked in `research/CURATION_NOTES.md`. Until the real data replaces every
`"sample": true` record, pages show a "Layout preview" ribbon.

## Removed in the December 2026 cleanup

Sign-in (Better Auth, Google), the Neon/Drizzle database and migrations,
Stripe Pro, Resend email alerts and their cron job, Inngest jobs, the AI
features, the Seats.aero/award-search code, the browser extension, the US
catalog, airports data and the old search page.

## Waiting on the owner (by hand; nothing in the code needs these any more)

- **Vercel environment variables to delete:** `DATABASE_URL`, `POSTGRES_URL`
  (and the other `POSTGRES_*`/`PG*` variables the Neon integration added),
  `DATABASE_POOL_MAX`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
  `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `STRIPE_SECRET_KEY`,
  `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRO_PRICE_ID`, `STRIPE_PRO_PRICE_ID_INR`,
  `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `PRO_CHECKOUT_ENABLED`,
  `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CRON_SECRET`, `ALERTS_TOKEN_SECRET`,
  `CORS_ALLOWED_ORIGINS`, `HEALTHCHECK_SECRET`, `UPSTASH_REDIS_REST_URL`,
  `UPSTASH_REDIS_REST_TOKEN`, `SEATS_AERO_API_KEY`, `GEMINI_API_KEY` (and any
  `GEMINI_*`, `ANTHROPIC_API_KEY`, `SERPAPI_KEY`), `INNGEST_EVENT_KEY`,
  `INNGEST_SIGNING_KEY`, `ADMIN_EMAIL`, `SENTRY_DSN` (the server now uses
  `NEXT_PUBLIC_SENTRY_DSN`), and any `NEXT_PUBLIC_SUPABASE_*` /
  `SUPABASE_SERVICE_ROLE_KEY` still there.
- **Services to close:** the Neon database (export first if you want the old
  user data), the Google OAuth client, the Stripe products, prices and webhook
  endpoint, the Resend domain/API key, the Inngest app, the Upstash Redis
  database, the Seats.aero key, the Gemini key, and the Supabase project.
