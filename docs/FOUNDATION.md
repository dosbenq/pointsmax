# PointsMax foundation

The engineering contract under the pages: the data, the engine, the wallet store, the
tokens and the few primitives. The product direction is `docs/DIRECTION.md`.

## 1. Data: answers only in the browser

- `research/` and `src/data/guide/banks/*.json` hold the evidence. Only server code and
  tests read them (`src/lib/guide/load.ts`, `model.ts`); no page does.
- `npm run data:build` (`research/build_guide_data.py`) also writes
  **`src/data/guide/client.json`**: cards (with `availability`: `open | closed |
  invitation`), programmes, banks, `capTerms` (deduplicated), routes and notices. No
  quotes, URLs, source or tracker names, details, conditions, card notes or bank
  summaries. Tiers are folded: `official` -> `confirmed`; `official_partial`, `reported`,
  stale -> `reported`; `disputed` or no rate -> `unconfirmed` (no ratio, no caps, no
  numbers). Minimums are structured (`min: { points, multipleOf, programmeUnits,
  uncertain }`). The build fails if free text in the bundle reads like evidence.
- Each card has a validated `shortName` ("HDFC Infinia", "Amex Platinum") for rows and
  tight spaces; the full `name` in titles. `featured` marks the common cards (order from
  `src/data/guide/site.json`).
- `src/lib/guide/client-data.ts` exports `data` (the index), `clientData`,
  `RATES_CHECKED`, `EXAMPLE_WALLET` and `EXAMPLE_POINTS` (1,00,000; labelled as an
  example wherever shown). Importing it ships about 9 KB gzipped; import it only in
  islands that compute (the home wallet, the card and programme tables). The cards
  index computes on the server and ships no bundle.
- Leak guards: `src/lib/guide/client-data.test.ts` (bundle vs full data, and no evidence
  tokens) and `npm run smoke:http` (every page's HTML and every script under
  `.next/static`). Tokens come from `scripts/evidence-tokens.mjs`.
- Tier marks: confirmed shows **no mark**; Reported and Unconfirmed use `StatusMark`,
  legends in `TIER_TEXT` (`calc/format.ts`). The footer says "Rates checked {date}".

## 2. The engine: `src/lib/guide/calc/` (the only place numbers are computed)

Pure TypeScript; every function takes the index (`data`) first. `When` is `'today'` or an
ISO date (rates after every announced change effective by then). Tested on a hand-made
bundle (`calc/fixture.ts`) and on the real data.

```ts
import { data } from '@/lib/guide/client-data'
import { transfer, walletReach, pointsNeeded } from '@/lib/guide/calc'

transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100000)
// { status: 'ok', tier: 'confirmed', ratio: [1, 2], pointsUsed: 30000, miles: 60000,
//   limits: [{ kind: 'allowance', allowanceId: 'card:axis-atlas:year:A', allowed: 30000 }], ... }
transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100000, '2027-01-01').miles // 15000 (2 : 1 from 1 Jan 2027)
```

- `transfer(index, card, programme, points, when?, { ledger? })`: allowances cut points to
  what is left; points move in whole steps (`stepOf`); below a minimum nothing moves;
  per-transaction caps only raise `transactions`. Status `no-route | unconfirmed |
  unclear` (after a notice that does not name the partner) gives no numbers.
- Allowance ids (`allowancesFor`): shared card caps are per card and group
  (`card:<slug>:<period>:<group|all>`); unshared caps per card and programme;
  programme-unit caps (Miles & More) are shared by every card of the bank.
- `walletReach(index, holdings, when?)`: per programme the wallet reaches, the routes
  (best first), the combined `miles` within every cap and the `contributions` of each
  card. This is the home page's list.
- `pointsNeeded(index, card, programme, target, when?)`: points (whole steps, at least
  the minimum), `periods`, `reachable`. This is the programme page's "Points needed".
- `termsAt`, `changeDates`, `allocate`, `allocateWallet`, `allowancesForCard`,
  `reachTarget`, and the format helpers (`formatNumber` with Indian grouping,
  `ratioText`, `unitWord`, `formatDate`, `daysBetween`, `daysText`, `TIER_TEXT`).
- The engine also keeps functions no page uses at present (`walletInsights`,
  `findGaps`, `planGoals`, `readWallet`, `similarCards`, ...), each tested; they are the
  engine's, not the interface's. `fillProse`, `overlap`, `bankStats`, `reachTarget` and
  `allowancesForCard` are used by the restored pages.

- Card reviews (`calc/review.ts`, `calc/rating.ts`, facts typed in `calc/facts.ts`):
  `pointsPer100`, `milesPer100` (best alliance airline, best per group, hotels),
  `bankValues` (percentage back only at the bank's own stated point values), `yearPicture`
  (a year at a monthly spend: base points, milestones, a year of `transfer()`s within monthly
  and yearly limits, the fee waiver), `goodFor`, `watchOut`, and `rateCard` (the PointsMax
  rating: `RATING` holds the parts, weights and scales; /how-we-check reads it). The facts
  come from `src/data/guide/card-facts.json` through `src/lib/guide/card-facts-data.ts`,
  server code only: pages pass one card's facts to the `CardReviewSpend` island.

**Words** (`src/lib/guide/words.ts`, tested): `limitSentences` ("Only 30,000 of your
1,00,000 EDGE Miles can go to Group A partners this year."), `limitTerms` (the "Limit"
cell), `minimumTerms`, `arrivalText` (transfer time in plain words, the bank's words
when they add something), `periodsText`, `allianceLabel`, `rankReach` (most miles first,
programmes without figures last). They describe engine results; they compute nothing.

## 3. State: the wallet store (`src/lib/guide/store/`)

```ts
const { state, store, hydrated } = useWallet()   // empty on the server and during hydration
store.addCard(slug, balance?) / removeCard / setBalance / setWhen / set / reset
addCardWithUndo(slug, name)                      // from any page: applies at once, toast with Undo and "See your wallet"
```

- Shape (`WalletState`, `v: 1`): `cards [{ card, balance|null }]` in order, `when`.
  `sanitizeWallet` makes anything valid and drops fields earlier versions saved (goals,
  material, active); `migrateWallet` is the upgrade hook.
- localStorage key `pm.wallet` (`wallet-keys.ts`, a plain module so server code gets the
  string); failures fall back to memory. Other tabs follow (storage event).
- Share URL: `shareHref(state)` -> `/wallet?w=1~hdfc-infinia.150000_axis-atlas~d:2027-01-01`;
  `decodeWallet`, `readSharedWallet(search)`. Links from earlier versions may carry
  `g:` and `m:` sections; they are read and ignored. Links from v3 and v4 (`/?w=...`, and
  the older `/?card=<slug>&points=<n>`) forward to `/wallet` with the query intact, by a
  temporary redirect (`SHARE_REDIRECTS` in `src/config/redirects.ts`) and by the
  before-paint script. `/wallet` reads both (`sharedFromQuery` in `components/wallet/model.ts`).
- The wallet object's material is a look, not wallet data: localStorage `pm.material`
  (`MATERIAL_KEY`), not in the share link; ids in `components/wallet/materials.ts`.
- No layout shift: pages are prerendered for a new visitor. `WalletPrepaint`
  (`prepaint.tsx`, in `<head>`) sets `html[data-wallet="own"|"shared"|"none"]` and
  `html[data-material]` before paint. On `/wallet`, `.pm-empty-only` hides the island for
  "own" and "shared" readers until hydration, and the page has a viewport-high minimum,
  so the footer never moves on screen. On `/` the start panel renders both variants (the
  way in, a returning reader's summary) at one fixed height and CSS shows one. The programme page hides its table before paint when the saved
  wallet holds a card that reaches the programme (the table moves those cards to the top
  after hydration). The cards index applies `?bank=` before paint with a small script and
  per-bank CSS. `useHydrated()` and `useToday()` (`src/lib/hooks/`) for browser-only
  values; `useSearch()` / `replaceSearch()` for the query string.

## 4. Design tokens (`src/styles/tokens.css`, `base.css`; the system is `docs/DESIGN.md`)

- Chalk canvas `--pm-bg`, white `--pm-raised` (panels, fields, tables), `--pm-sunken`
  (wells, table heads), ink `--pm-fg`, `--pm-fg-soft`, `--pm-fg-muted`, `--pm-rule`,
  `--pm-rule-strong`, `--pm-field`; jade `--pm-brand` (also `--pm-accent`, 6.1 : 1 on
  chalk) with `-strong`, `-soft`, `-wash`, `-mint`; `--pm-warn`, `--pm-danger`. Colours are
  "R G B" triplets: `rgb(var(--pm-fg) / 0.5)`. Tailwind exposes `bg`, `fg`, `rule`,
  `accent` for layout utilities.
- Type: Instrument Sans for everything (`brandFont` in `components/guide/fonts.ts`),
  tabular figures on the whole page; `pm-display`, `pm-h1`, `pm-h2`, `pm-h3`, `pm-lead`,
  `pm-eyebrow`, `pm-num`, `pm-fig`.
- Shared patterns in `base.css`: `pm-page`, `pm-pagehead`, `pm-panel`, `pm-btn` (jade),
  `pm-btn--quiet`, `pm-btn--sm`, `pm-btn--ink`, `pm-textbtn`, `pm-link`, `pm-input`,
  `pm-fieldlabel`, `pm-chips` and `pm-chip`, `pm-tag`, `pm-notice`, `pm-ratio`, `pm-well`,
  `pm-cardpic` and `pm-grow` (a card grows to 1.04 and lifts 3 px on hover and focus,
  not under reduced motion), `pm-table` (a white panel; stacks into labelled rows under
  48rem, using `data-label` on each cell), `pm-add`, the toast, `pm-status`, `pm-settle`,
  and `pm-prose` for the footer pages.
- Motion: `--pm-dur-ui` 150 ms, `--pm-dur-lift` 260 ms, `--pm-dur-card` 350 ms,
  `--pm-dur-figure` 320 ms, `--pm-ease`. Reduced motion makes every transition instant.
  Full page loads cross-fade; a card picture named with `vtStyle('card', slug)` travels
  from the cards index to its page.
- Focus: 2 px jade ring, never removed.
- Logo: `components/shell/Logo.tsx`, files in `public/brand/`.

## 5. Primitives (`src/components/ui/`)

| Primitive | Notes |
| --- | --- |
| `CardFace` | The card's picture (owned by the card-images work). Fills its parent. Never rely on text inside it. |
| `CardPic` | `CardFace` in an ID-1 box (1.586 : 1); `faceData(card)`. Decorative: the card's name is always printed beside it. |
| `Emblem` | A programme's emblem from `public/art/marks/<slug>.svg` (our own drawings, `npm run art:marks`). Decorative. |
| `AddToWallet` | "Add to wallet" / "In your wallet"; both labels share one cell so the width never changes. |
| `StatusMark` | The Reported / Unconfirmed mark; nothing for confirmed. |
| `LiveRegion` | Polite, debounced announcement of a result. |
| `Toaster` / `showToast` | Mounted in the root layout. |
| `TransitionLink`, `vtStyle`, `RouteChangeSignal` | Shared-element view transitions; name one instance per page. |

Page parts: `components/home/` (`HomeHero`, the swappable top block, and `HomeStart`),
`components/wallet/` (`WalletPage`, `Shelf` and `shelf.css` with the materials, `InHand`,
`Picker` with its own `picker.css`, `PointsField`, `Results`, `model.ts`, `facts.ts`:
`cardReach`, `walletSummary`; walls baked by `scripts/art/wallet-walls.mjs`),
`components/cards/` (`CardsIndex`, `CardRoutes`), `components/programs/`
(`ProgrammeCards`), `components/shell/` (`SiteShell`, `nav.ts`), `components/LegalPage.tsx`,
and the restored pages (v4), each with a pure, tested model beside its components:

| Folder | Model | Notes |
| --- | --- | --- |
| `compare/` | `model.ts`: `compareCards`, `decide`, `matchUps`, `rivals`, `contenders`, `cardsFromSearch`, `searchFor`, `spendFromSearch`; `entry.ts`: `toEntry` / `factsOf` (the card facts packed for the client, about 3.4 KB gzipped for every card); `head-to-head.ts`: `headToHead` (verdict, rows, "choose this card if") | The numbers are `calc/head-to-head.ts` (`markBest`, `loungeLevel`, `cardReach`, `cardYear`, `contest`). Uses the wallet's `Picker`. |
| `news/` | `changes.ts`: `announcedChanges`, `cardChange`, `bandRows`, `allowanceSentences`, `heldFirst`; `model.ts`: `buildFeed`, `feedSections`, `latestItems`; `data.ts` (server only): `checkNews`, `readNews`, `NEWS` | `research/evidence/news.json` holds dated news with sources; `data.ts` validates it (a date, one to three sentences, known cards and programmes, an https source) and strips the sources; the search gets headlines from the server through the header. `ChangeTable` is the before-and-after table. |
| `banks/` | `model.ts`: `bankHowItWorks`, `bankCards`, `bankProgrammes`, `bankChanges` | `onward.css`: the one line of links on card and programme pages. |
| `money/` | `src/lib/money/model.ts`: `buildMoney`, `buildCalendar`, `suggestLimit` | Statements read in the browser, from Gmail, Outlook or chosen PDFs: see [MONEY.md](MONEY.md). Store: `money-store.ts` (`pm.money`). Everything on the page sits in `ph-no-capture`. |
| `search/` | `search-index.ts`: `buildSearchIndex`, `search`, `popular` | `SearchTrigger` is in the header; `SearchDialog` and the index load on first open. |

Before paint: `/compare?cards=` hides the empty tool until hydration
(`html[data-compare-pending]`); `/news` hides its list for readers whose wallet holds a
card in the news (`html[data-held-news]`), as the programme page does.

## 6. Conventions

- Pages are server components that prerender their default state; islands render the
  same frame on the server and in hydration and swap browser-only values after
  `useHydrated()`.
- Shared constants live in plain modules: importing a constant from a `'use client'`
  module into a server component gives a client reference, not the value.
- Never compute a number outside `calc/`. Never show a rate without its tier mark;
  unconfirmed shows no figures. Reported never ranks above confirmed at the same value.
- A `<details>` (or any block) inside a `<p>` breaks hydration (React error #418).
- Nothing third-party may touch `<body>` before hydration: PostHog starts after load and
  idle (`src/lib/posthog.ts`).
- Copy: plain, short, concrete, "programme", no em dashes, Indian grouping everywhere.
- Commands: `npm run lint`, `npm run typecheck`, `npm run test -- --run`,
  `npm run build`, `npm run smoke:http`, `npm run quality:gates`, `npm run data:check`,
  and with Playwright `npm run e2e`, `npm run a11y`, `npm run perf`.
