# PointsMax v2 foundation

The shared base for the v2 pages. Read this, then open `/kit` (noindexed): every primitive in its states, on Paper and Night, with real cards. The product direction is the owner's DIRECTION.md (held by the session lead); this file is the engineering contract.

## 1. Data: answers only in the browser

- `research/` and `src/data/guide/banks/*.json` hold the evidence. Nothing is deleted. Only server code may read them (`src/lib/guide/load.ts`, `model.ts`).
- `npm run data:build` (`research/build_guide_data.py`) also writes **`src/data/guide/client.json`**: cards (with `availability`: `open | closed | invitation`), programmes, banks, `capTerms` (deduplicated), routes and notices. No quotes, URLs, source or tracker names, details, conditions, card notes or bank summaries. Tiers are folded: `official` -> `confirmed`; `official_partial`, `reported`, stale -> `reported`; `disputed` or no rate -> `unconfirmed` (no ratio, no caps, no numbers). Minimums are structured (`min: { points, multipleOf, programmeUnits, uncertain }`). The build fails if free text in the bundle reads like evidence.
- Each card has a validated `shortName` ("HDFC Infinia", "Amex Platinum") from `CARD_SHORT_NAMES` in the data build: use it in sentences, tiles, rows and anywhere space is tight; the full `name` in titles.
- `src/lib/guide/client-data.ts` exports `data` (the index), `clientData`, `RATES_CHECKED`, `EXAMPLE_WALLET` (Infinia, Atlas, Amex Platinum Charge, SBI Miles Elite) and `EXAMPLE_POINTS` (1,00,000; label it "an example balance" wherever shown). Importing it ships about 9 KB gzipped; import it only in islands that compute.
- Leak guards: `src/lib/guide/client-data.test.ts` (bundle vs full data, and no evidence tokens) and `npm run smoke:http` (every page's HTML and every script under `.next/static`). Tokens come from `scripts/evidence-tokens.mjs`.
- Interface wording for tiers: confirmed shows **no mark**; Reported and Unconfirmed use `StatusMark`; legends live in `TIER_TEXT` (`calc/format.ts`). The site-level line is "Rates checked {formatDate(RATES_CHECKED)} · How we check" (`/how-we-check`).

## 2. The engine: `src/lib/guide/calc/` (the only place numbers are computed)

Pure TypeScript; every function takes the index (`data`) first. `When` is `'today'` or an ISO date (rates after every announced change effective by then). Tested on a hand-made bundle (`calc/fixture.ts`) and on the real data.

```ts
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { transfer, allocate, pointsNeeded, reachTarget, walletInsights, readWallet, planGoals } from '@/lib/guide/calc'

transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100000)
// { status: 'ok', tier: 'confirmed', ratio: [1, 2], pointsUsed: 30000, miles: 60000,
//   limits: [{ kind: 'allowance', allowanceId: 'card:axis-atlas:year:A', allowed: 30000 }],
//   allowances: [{ allowance: { amount: 30000, period: 'year', shared: true, ... }, usedBefore: 0, uses: 30000, remaining: 0 }],
//   transactions: 1, changed: false }
transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100000, '2027-01-01').miles // 15000 (2:1 from 1 Jan 2027)
```

- `transfer(index, card, programme, points, when?, { ledger? })`: allowances cut points to what is left (after the ledger); points move in whole steps (`stepOf`: the ratio block and the bank's multiple); below a minimum nothing moves; per-transaction caps only raise `transactions`. Status `no-route | unconfirmed | unclear` (after a notice that does not name the partner) gives no numbers.
- Allowance ids (`allowancesFor`): shared card caps are per card and group (`card:<slug>:<period>:<group|all>`); unshared card caps per card and programme; programme-unit caps (Miles & More) are shared by every card of the bank. Assumption: two cards of one bank do not share a "per customer ID" allowance (amounts differ by card); conservative where it matters.
- `allocate(index, card, sends[], when?, ledger?)`: several partners drawing on one allowance, in order. `allowancesForCard` lists a card's allowances and the partners on each (for meters). `roomLeft`, `changeDates`, `termsAt`, `addToLedger`.
- `pointsNeeded(index, card, programme, target, when?, ledger?)`: points (whole steps, at least the minimum), `periods`, `fitsInOnePeriod`, `roomNow/roomPerPeriod`, `binding` allowance. `reachTarget(index, programme, target, when?, { cards? })`: ranked (fewest points, then confirmed before reported, then periods); `best` on the top ones.
- Wallet (`calc/wallet.ts`): `walletReach` (per programme, within caps, with `contributions`), `allocateWallet` (the reader's own sends with balances), `walletInsights` (programmes in reach by kind and alliance, banks and `signatureBank`, `workhorse`, `strongestRoute`, `tightestCap`, balances, `changes` with `daysUntil`, `coverage` counts for honest captions, `gaps`), `findGaps` (alliance gaps with `level: 'none' | 'thin'`, programme gaps `unreached | poor-rate`, cap gaps; never a `closed` card), `nextInWallet` (three, one per reason), `planGoals` (shared balances and allowances across goals; `limitedBy: 'balance' | 'cap'`; `afterChange`).
- Words (`calc/read.ts`): `readWallet` -> `{ headline, gap }` ("Star Alliance heavy, with an Axis habit." / "Hotels are covered; SkyTeam is the thinnest."); thresholds `HEAVY_RATIO`, `COVERED_SHARE`; `suggestionReason`, `SUGGESTION_LABEL`.
- Human units (`calc/labels.ts`): `timePill`, `exactTimeNote` (the bank's words only when they add to the pill), `minimumPills`, `capPills` (tested thresholds); exact terms stay beside them.
- Relations (`calc/relations.ts`): `overlap`, `similarCards` (Near-identical reach / Close / Partial), `bankStats`, `programmeStats`, `cardFaq`, `faqJsonLd`.
- Reach and headlines (`calc/reach.ts`): `reachCount(index, card, when)` -> `{ programmes, numbered, unstated }`: a partner an announced change leaves without a stated rate is still reached, so reach after a change is never shown as lost ("27 programmes, 10 with rates not yet stated": `reachPhrase`, `unstatedNote`). `headlineRank(index, results)` chooses what a summary leads with (the alliance airline where the most arrives, then any airline, then a hotel; confirmed before reported at equal units) with `HEADLINE_LABEL`; the home hero, the card page and the wallet's "What they become" tile use it.
- Prose (`calc/prose.ts`): every number in prose is a token, `fillProse(data, text, EXAMPLE_POINTS)`: `{{miles:card>programme}}`, `{{miles:card>programme@50000}}`, `{{points:card>programme@60000}}`, `{{ratio:card>programme}}`, `{{cap:card>programme}}`, `{{date:change-id}}`, `|after` for post-change rates. Throws on anything it cannot fill truthfully. Guide files may contain digits only inside tokens.
- Format (`calc/format.ts`): `changeStatus` (ahead / today / past), `formatNumber` (lakh grouping), `formatLakh`, `ratioText`, `describeRatio`, `unitWord`, `periodWord`, `periodCount`, `allowanceText`, `allowanceScope`, `formatDate`, `daysBetween`, `daysText`, `numberWord`, `TIER_TEXT`.
- Page views (`src/lib/guide/views.ts`): `cardSummary`, `programmeSummary`, `bestRate`, `rateLadder`, `compareRoutes`.

## 3. State: the wallet store (`src/lib/guide/store/`)

```ts
const { state, store, hydrated } = useWallet()          // own wallet; empty on server and during hydration
const { state, isExample } = useWalletOrExample(EXAMPLE) // example on server/hydration, own after
store.addCard(slug, balance?) / removeCard / setBalance / moveCard(from, to) / setWhen / setMaterial / setActive / addGoal / updateGoal / removeGoal / reset / set
addCardWithUndo(slug, name)  // from any page: applies at once, toast with Undo and "Open wallet"
```

- Shape (`WalletState`, `v: 1`): `cards [{ card, balance|null }]` in order, `when`, `material` (the art library's ids: `tan-leather`, `black-saffiano`, `walnut-tray`, `marble-stand`, `aubergine-travel`), `goals [{ programme, target }]`, `active`. `sanitizeWallet` makes anything valid; `migrateWallet` is the upgrade hook.
- localStorage key `pm.wallet`; failures fall back to memory. Other tabs follow (storage event). The header count reads storage directly (`useWalletCount`, no data bundle).
- Share URL: `shareHref(state)` -> `/wallet?w=1~hdfc-infinia.150000_axis-atlas~g:singapore-krisflyer.80000~m:marble-stand~d:2027-01-01`; `decodeWallet`, `readSharedWallet(search)`, `useSharedWallet()` (read-only view), `useAdoptWallet()`, `useWalletUrlSync()`.
- No layout shift: render the example (or a fixed frame) first, swap after hydration in a frame whose size does not depend on the content. `WalletPrepaint` (in `<head>`) sets `html[data-wallet="own"|"none"]` before paint; mark example-only words with class `pm-example-only` so returning readers never see them flash. `useHydrated()` (`src/lib/hooks/use-hydrated.ts`) for browser-only values (today's date).

## 4. Design tokens (`src/styles/tokens.css`, exposed in `tailwind.config.ts`)

- Surfaces: `data-surface="paper" | "night"` (or `<Surface tone="paper|paper-deep|night">`); Night carries the dusk light (`data-dusk`). Semantic colours follow the surface: Tailwind `bg-bg`, `bg-bg-deep`, `bg-raised`, `text-fg`, `text-fg-soft`, `text-fg-muted`, `border-rule`, `border-rule-strong`, `text-accent`, `bg-accent-soft` (CSS `rgb(var(--pm-fg) / .5)`).
- Palette triplets `--pm-c-*` (paper, ink, terracotta, night, chalk, ember, amber, aubergine, indigo, sage, slate, ...). The plain `--pm-paper|ink|terracotta|night|amber|aubergine|indigo` are colours for the art library.
- Accents: one `--accent` per component (class `pm-accent`, `accentStyle(rgb)`); tints derived with `color-mix`: `--accent-band|border|text|hover|solid` (Tailwind `bg-acc-band`, `text-acc-text`, ...), stronger on Night. Palettes in `src/lib/guide/accents.ts`: `bankAccent(bank)`, `programmeAccent(programme)` (Star Alliance, oneworld, SkyTeam, Unaligned, Hotels). Compare sides: `--pm-side-a|b|c`.
- Type: Fraunces display, Inter text; `text-g-display|h1|h2|h3|lead|body|small`, numbers `text-num-hero|xl|lg|md|sm` with class `pm-num` (lining tabular figures), labels `pm-label`. One heading scale for every page: tokens `--pm-t-display`, `--pm-t-h2`, `--pm-t-h3`, `--pm-t-lead` and classes `pm-display` (page titles on instrument and index pages), `pm-h2` (section titles), `pm-h3`, `pm-lead`, `pm-eyebrow` (the tracked label over a section, in the surface's accent: terracotta on Paper, amber on Night).
- Space: `py-section`, `py-section-tight`, `px-gutter`, `max-w-page`, `max-w-measure`. Radii `--pm-r-xs..lg`, `--pm-r-card`. Elevation `shadow-elev-1..4`, `shadow-edge`.
- Motion: three speeds `--pm-dur-ui` 150ms, `--pm-dur-card` 350ms, `--pm-dur-object` 450ms (Tailwind `duration-ui|card|object`); one easing `--pm-ease`; `--pm-spring` / `--pm-spring-soft` (sampled springs) for objects. Transform, opacity and shadow only; hover only inside `@media (hover: hover)`. Reduced motion: every transition is instant (state changes stay visible).
- Focus: 2px ring in `--pm-focus` (terracotta on Paper, amber on Night), never removed.
- Buttons: one family in `base.css`: `pm-btn` (solid, the action), `pm-btn pm-btn--ghost` (the alternative), `pm-btn--sm`. No page defines its own button.
- Surfaces by page: instrument and index pages (home, cards, banks, programmes, compare, changes, guides, how we check) open on a Night band and the header is Night; the Wallet and the legal pages open on Paper and their header is Paper (the header takes the surface of the first band, `SiteShell surface`).

## 5. Primitives (`src/components/ui/`)

| Primitive | Props (main) | Notes |
| --- | --- | --- |
| `CardObject` | `card` (ClientCard or face), `size` xs/sm/md/lg/hero/fill, `tilt`, `maxTilt`, `lifted`, `flipped`, `back`, `shadow`, `tab`, `priority`, `transitionName` (true = `card-<slug>`), `label` | Tilt (pointer; touch while pressed), glare, cast and contact shadows, lift, flip (CardBack from the art), name tab outside the card. Wrap in `.pm-co-host` to lift on hover/focus. Sets `--pma-sheen-x/y`. |
| `CardDeck` | `cards`, `value`, `onChange`, `label`, `size`, `spread` | Fanned radio group (arrows, Home/End). Fixed height. |
| `CardStack` | `cards`, `layout` slots/row, `selected`, `onSelect`, `onReorder`, `flipped`, `back`, `label` | Drag (press-hold on touch) or Space+arrows to reorder; announced. |
| `CardPicker` + `Sheet` | `cards`, `banks`, `selected`, `onPick`, `meta` / `open`, `onClose`, `title` | Search, bank chips with counts, arrow-key grid; native dialog, bottom sheet on phones. |
| `PointsInput` | `value`, `onChange`, `unit`, `min`, `max`, `presets`, `slider`, `stepper`, `hint`, `size` hero/md/sm | Lakh grouping while typing, size-aware steps, log slider. |
| `NumberRoll` | `value`, `minChars`, `align`, `srSuffix`, `skin` roll/flip | Pair with `LiveRegion` (debounced polite announcement). |
| `BoardingPass` / `PassField` | `children`, `stub`, `header`, `tone` paper/night/ember, `muted`, `barcode`, `transitionName` | Real notches; stub below under a 30rem container. |
| `CapMeter` | `allowance`, `segments [{ id, label, amount, current }]`, `pointsName`, `asked`, `legend` | Shared allowances: several partners on one bar; overflow tail. |
| `WhenSwitch` | `dates` (`changeDates`), `value`, `onChange`, `countdown` | Native radios; countdown after hydration. |
| `StatusMark`, `StatusLegend`, `UnconfirmedNote` | `tier`, `compact` | Nothing for confirmed. |
| `FlightPath` + `useFlight` | `from`, `to`, `marker`, `art`, `run`, `bend`, `label`, `tone` | Marker (art's plane) flies on `run` change. |
| `Reveal` | `stagger`, `effect` | Plays once, only for content below the fold at hydration. |
| Charts: `Donut`, `BarList`, `StatTile`, `StatRow`, `Chip` | see `charts.tsx`, `editorial.tsx` | Text carries every value; tiles that have nothing to say are left out (pass `null`). |
| `SentenceForm`, `InlineSelect`, `InlineNumber` | | A sentence as the form, native controls. |
| `Stage`, `RankedPick`, `Pills`, `AnatomyPanel`, `TargetBlock`, `ExplainedLinkRow`, `Wall` | `editorial.tsx` | Staging, picks, plain-language anatomy, target, explained links, walls by alliance/bank. `TargetBlock` (`label`, `aside`, `title`, `titleId`, `media`, `target`, `note`, children) is a ticket surface (strip, perforation, notches, accent glow) shared by programme pages and the reach guides. |
| `StickyActionBar` | `twinId` | Shows while its inline twin is out of view. |
| `SectionHead` | `id`, `eyebrow`, `title`, `lead`, `action {href,label}`, `as` | `editorial.tsx`. The one section header on every page. |
| `WalletButton` | `card`, `name`, `balance`, `size` md/sm/tile, `openLink` | "Add to wallet" / "In your wallet" everywhere: `addCardWithUndo` (the one toast with Undo and "Open wallet"), removes with Undo when held, the header badge ticks; both labels share one cell so the width never changes. |
| `InWalletMark` | `card` | A tick over a card the reader holds, after hydration; absolute, so nothing moves. |
| `DaysChip`, `ChangeWhen`, `DateText`, `useToday` | `effective`, `buildDate` (default `RATES_CHECKED`) | `ChangeDate.tsx`. The one way an announced change's timing is shown ("In 22 days"); prerendered from the rates-checked date, corrected after hydration. |
| `ArrivalText`, `arrivalText` | `time` | `terms.tsx`. A transfer time said once: the pill, and the bank's words only when they add something. |
| `PassFold` | `children`, `label` | Folds a boarding pass's terms behind a button when the pass is under 30rem wide; always open above. With the pass's compact stub this is the dense phone pass. |
| `Toaster` / `showToast` | | Mounted in the root layout. |
| `LineupStrip`, `WinPill`, `winnerOf`, `sideColor` | `compare.tsx` | Win only where sides differ; reported never beats confirmed at equal value. |
| `Surface`, `Container` | | Section rhythm. |
| View transitions | `TransitionLink`, `vtName(kind, slug)`, `vtStyle` (from `vt-names.ts` in server components), `transitionTo`, `RouteChangeSignal` (in layout) | Name only one instance per page. The card object and the programme emblem travel from: the home walls, the card wall and bank pages, the programme wall, the wallet (cards and suggestions), compare, the guides' picks and search results. |

Shell (`src/components/shell/`): `SiteShell` (`current`, `surface` of the first band, `endsWithBand`), `SiteHeader`, `SiteFooter`, `MAIN_NAV`, `ABOUT_NAV`. `GuideShell` (v1 name) wraps it.

Art library (`src/components/guide/art/`, see its README): used, not rebuilt. `WalletSurface` + `WalletMaterialSwitch` (render `CardObject` with `shadow={false}` in its slots), `ProgrammeMark`, `DuskSky`, `PathArc`/`Marker`, pass ornaments, `FlipBoard`, `Icon`, chart ornaments, `CardBack`/`CardSheen`, `DuskPhoto`, `Spot`/`Skeleton`. `Gallery` is mounted on `/kit`.

## 6. Ownership for the four feature agents

| Agent | May edit | 
| --- | --- |
| 1 Home and wallet | `src/app/page.tsx`, `src/app/wallet/**`, new `src/components/home/**`, `src/components/wallet/**` |
| 2 Cards | `src/app/cards/**`, `src/components/cards/**` (v1 `RouteRow`, `PickBlock`, `AddToWallet` and the cards `WalletButton` are gone: use `ui/WalletButton`, `ui/terms`) |
| 3 Programmes and compare | `src/app/programs/**`, `src/app/compare/**`, `src/components/guide/ProgramFinder.tsx`, `src/components/programs/**` (the folder follows the route, `programs/`; page copy says "programme"), `src/components/compare/**` |
| 4 Changes and guides | `src/app/changes/**`, `src/app/guides/**`, `src/app/how-we-check/**`, `src/data/guide/guides/**`, `src/components/guide/PickBlock.tsx`, `GuideCard.tsx`, `ChangeNotices.tsx`, new `src/components/guides/**` |

Shared, change only with care (additive changes; keep tests green; note it in your report): `src/lib/guide/calc/**`, `client-data.ts`, `views.ts`, `accents.ts`, `store/**`, `src/components/ui/**`, `src/components/shell/**`, `src/styles/**`, `tailwind.config.ts`, `src/app/layout.tsx`, `src/app/kit/**`, `research/**`, `scripts/**`, `src/lib/sitemap.ts`. The art library belongs to the art agent: wrap, do not edit. `Browse.tsx` is shared by agents 1 to 3 (home tiles and index helpers).

## 7. Conventions

- Client components carry `'use client'` and live in `src/components/ui|<feature>`; pages stay server components that prerender a real default state (an example balance, labelled; the example wallet). Islands must render the same frame on the server and in hydration; swap browser-only values after `useHydrated()`.
- Never compute a number outside `calc/`. Never show a rate without its tier mark; unconfirmed shows `UnconfirmedNote` and nothing else. Reported never wins "best" over confirmed at the same rate.
- Never import `load.ts`, `model.ts` or bank files from client code. Guide prose numbers are tokens.
- View transitions: `vtName('card', slug)` on exactly one element per page (the list's primary instance and the detail hero); `ProgrammeMark style={vtStyle('programme', slug)}`.
- Copy: plain, no hype, no em dashes, "programme". Indian grouping everywhere (`formatNumber`).
- Nothing third-party may touch `<body>` before hydration: PostHog starts after load and idle (`src/lib/posthog.ts`); keep it that way, or React throws #418.
- Commands: `npm run lint`, `npx tsc --noEmit`, `npm run test -- --run`, `npm run build`, `npm run smoke:http`, `npm run quality:gates`, `npm run data:build`.
