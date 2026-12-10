# Contributing to PointsMax

## Before you open a pull request

```bash
npm run lint            # no warnings allowed
npm run typecheck       # app and tests
npm run data:check      # only if you touched research/ or the data build
npm run test -- --run
npm run build
npm run smoke:http      # if pages, routes, metadata, redirects or headers changed
npm run e2e             # if an interactive journey changed (needs Playwright locally)
npm run quality:gates   # after committing: it checks the committed diff
```

CI (`.github/workflows/ci.yml`) runs all of these except `e2e`, plus
`npm audit --omit=dev --audit-level=high`.

## Rules

- **Facts only.** Data changes start in `research/evidence/` and go through
  `npm run data:build` (`research/README.md`). Never type a rate, cap or date into a page
  or a guide: guide prose uses tokens that the engine fills. No valuations, award prices,
  seat counts or bonuses no source shows.
- **Evidence stays off the pages.** Client code imports `src/lib/guide/client-data.ts`,
  never the bank files, `load.ts` or `model.ts`. The leak guards (tests and smoke) fail on
  any quote, URL or source name in a page or script.
- **One engine.** Numbers are computed in `src/lib/guide/calc/` and nowhere else.
- **Tests with behaviour.** A change in behaviour comes with a test change. Never skip or
  weaken a test to get green.
- **No `any`** without an `@any-waiver` comment explaining why (`quality:no-new-any`).
- **URLs in code live in `src/config/`** (`quality:no-hardcoded`).
- **Security headers and the Content-Security-Policy** are defined once, in
  `src/config/security-headers.ts`. A new third-party service needs its host there and a
  reason; prefer loading it after the page is interactive, as Sentry and PostHog are.
- **Copy:** plain and specific, no hype words, no em dashes, "programme", Indian number
  grouping.
- **Keep the scope small.** One concern per pull request.
