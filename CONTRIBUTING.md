# Contributing to PointsMax

## Before you open a pull request

```bash
npm run lint
npx tsc --noEmit
npm run test -- --run
npm run build
npm run smoke:http      # if pages, routes, redirects or headers changed
npm run quality:gates   # run after committing: it checks the committed diff
```

CI (`.github/workflows/ci.yml`) runs all of these plus `npm audit --omit=dev`
(fails on high or critical advisories). Fill in the pull request template.

## Rules

- **Facts only.** Every transfer on the site needs a source and a checked-on
  date. Never add estimated prices, cents-per-point, seat counts or bonuses
  that no source shows. Data changes go through `research/` and
  `src/data/guide/` (see `README.md`).
- **Tests with behaviour.** A change in behaviour comes with a test change.
  Never skip or weaken a test to get green.
- **No `any`** without an `@any-waiver` comment explaining why
  (`quality:no-new-any`).
- **URLs in code live in `src/config/`** (`quality:no-hardcoded`). Source links
  in the guide JSON are data and are fine where they are.
- **Security headers and the Content-Security-Policy** are defined once, in
  `src/config/security-headers.ts`. If you add a third-party service, add its
  host there and say why.
- **Keep the scope small.** One concern per pull request.
