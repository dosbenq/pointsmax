# PointsMax v2: product and design direction

Decided December 2026. Every change to v2 follows this. The engineering contract
(engine, store, primitives) is `docs/V2_FOUNDATION.md`.

## The decision

PointsMax is **an instrument**, not a reference magazine: the most beautiful and the most
correct way for an Indian cardholder to see what their points can become. The first thing
on the site is a live tool. You pick your card (a tactile object, not a dropdown row),
enter your points and watch where they can go: every destination, the miles that actually
arrive, **limited by the bank's real caps and shared allowances, and switchable between
today and after an announced change**. Everything else on the site (card pages, programme
pages, comparison, changes, guides) is the same instrument seen from another side.
Evidence stays inside the repository; the interface shows answers.

What matters is utility and aesthetics, not a long feature list. The experience should be
well beyond a minimum product: rich, considered elements and transitions, and real imagery.

## What we aim to be best at

1. **Being right, visibly.** Caps, shared group allowances, minimum transfers, per-month
   versus per-year limits and announced future ratios are part of every number shown. The
   correctness should be felt: a cap meter that fills, an allowance shared across partners
   that visibly drains when you allocate to one, a "today / from 1 Jan 2027" switch that
   makes the numbers roll. A calculator that ignores caps (turning 1,00,000 points into
   miles a yearly cap forbids) is exactly what we must never be.
2. **Tactility and craft.** Cards are objects with depth, light and weight. Results arrive
   like a departures board and settle into boarding passes. Numbers roll, not pop. Pages
   hand elements to each other. Warm and editorial, like a well-made physical instrument,
   not a dashboard.
3. **Your wallet, no account.** People hold several cards. Add each with its balance (kept
   only in the browser) and see combined reach per programme, allocated within every cap.
   Shareable by URL.

We will not show: rupee valuations of points, award prices we have not sourced, seat
availability, affiliate or "apply" links, or anything that needs an account or a server.
No made-up numbers anywhere, including demos, defaults and empty states: defaults are real
cards with a neutral example balance, labelled as an example.

## Evidence: off the pages, kept inside

Pages never show source quotes, source names or links, "what each side says",
corroborating sources, research notes, tracker names or per-row "checked on" lines.

Pages do show, minimal and calm:
- a page- or site-level "Rates checked <date>" line (from the data's `checked_on`);
- a one-word status only where a rate is **not** confirmed by the bank: **Reported**
  (tiers `reported` and `official_partial`, and stale rows), a small quiet mark with a
  one-line legend ("Not published by the bank; reported by independent trackers"); and
  **Unconfirmed** (tier `disputed`): no ratio, no calculation, one neutral line ("We could
  not confirm this route. Check your bank's app before relying on it."). Bank-confirmed
  rows carry no mark: the default is trust;
- one short "How we check" page: what the statuses mean, the checked date, and that terms
  change.

The engine respects the tiers: Unconfirmed rows never produce numbers; Reported rows are
computed but flagged, and never win "best" over a confirmed row at the same rate.
Nothing is deleted internally: `research/` and the full data files stay. The browser gets
a slim bundle generated at build time, with no quotes, URLs, details or source names.

## The Wallet is the centrepiece

Modelled on the best "collection shelf" pages: a physical object holding the person's
things, a one-sentence reading of the collection, small stats and charts, reasoned
suggestions, a wishlist and a shareable page. For cards, built only from facts we hold:

1. **A physical wallet** holding the person's cards as objects, in a material they choose
   (tan leather, black saffiano, a walnut-and-brass tray, a marble stand, a travel
   holder). Cards slot in, fan out, reorder, tilt and flip. An example wallet with real
   cards is shown before anyone adds anything.
2. **"Your wallet, read"**: one generated sentence in a confident voice ("Star Alliance
   heavy, with an Axis habit.") and a second line naming the gap ("Hotels are covered;
   SkyTeam is the thinnest."). Deterministic templates over computed facts; never
   invented.
3. **Stat tiles and small charts**, all computed by the engine: programmes in reach (and
   of how many), alliance coverage, airlines versus hotels, the signature bank, the
   workhorse card, the strongest route, the tightest cap, total points and what they
   become in each programme within every cap, and "changing soon" with a countdown.
4. **"Next in the wallet"**: three reasoned suggestions (fills an alliance, reaches a
   programme you cannot reach or reach only poorly, lifts a cap). Each links to our own
   card page, never to a bank; never a card reported closed to new applicants; worded as
   reach, not advice to apply.
5. **Goals**: "N miles in programme X", with progress from balances, which card sends
   what, whether the caps allow it this year, and what an announced change does to it.
6. **A shareable wallet page** in the chosen material, encoded in the URL (cards, optional
   balances, goals, material), read-only for visitors, with "make your own".

## Information architecture

- `/` the instrument; below it the wallet invitation, what is changing, browse by card,
  browse by programme, a few guides.
- `/wallet` the Wallet.
- `/cards`, `/cards/[slug]`: the card as a hero object; a balance control drives every
  row; cap meters per group; the today/after switch when a change is announced.
- `/banks`, `/banks/[slug]`: banks with computed stats.
- `/programs`, `/programs/[slug]`: reach a target: "I need N miles here" gives the cards
  that get there, the points, within caps or not, ranked, as boarding passes.
- `/compare`: two or three cards side by side.
- `/changes`: announced changes with before and after and a countdown.
- `/guides`, `/guides/[slug]`: fewer words, live widgets instead of static figures.
- `/how-we-check`, `/privacy`, `/terms`. Old URLs keep working.

## Visual direction: "the departures hall at dusk"

Keep the identity: **Fraunces** (display) and **Inter** (text), paper `#F7F2EA`, ink
`#1E1A16`, terracotta `#A13F1D`; evolve it from magazine to instrument.

- **Two surfaces.** Paper for reading, and **Night** for the instrument: a deep warm
  near-black (`#14110E`) lit by a dusk gradient (ember terracotta into amber `#E9B872`,
  with aubergine and indigo depth at the edges). The move between them is part of the
  page rhythm.
- **Motifs.** The card object (our own illustrations, with tilt, sheen and contact
  shadow, a fanned deck for picking); the boarding pass (perforation, stub, notches); the
  departures board (rolling numbers, tabular figures, tracked small-caps labels); the
  flight path (thin dashed arcs and a moving marker); programme emblems (original abstract
  marks, never real logos).
- **Photography** for atmosphere only, large and graded towards the dusk palette, never
  filler.
- **Type.** Confident display type; numbers are heroes (large Fraunces numerals with
  tabular lining figures; unit in small Inter; a tiny tracked label above).
- **Not** a blue SaaS template, not glassmorphism everywhere, not neon, not generic
  gradients. Warm, precise, a little cinematic.

## Motion

- One easing (`cubic-bezier(.2,.7,.2,1)`) and a soft spring for physical objects; three
  speeds (about 150 ms interface, 350 ms cards and containers, 450 ms objects). Transform,
  opacity and shadow only; 60 fps on a mid-range phone.
- Shared-element transitions between pages with the View Transitions API, progressively
  enhanced.
- Numbers roll when inputs change; lists re-rank; meters fill; results stagger in once.
- `prefers-reduced-motion`: everything works with no movement.
- Hover is an enhancement: every interaction has a touch and a keyboard equivalent.

## Principles taken from studying the best collection sites

1. One accent per object, everything else derived: cards tinted by their bank,
   programmes by their alliance, through one CSS variable and `color-mix` tints; a side in
   a comparison keeps its colour down the page.
2. Objects are staged physically everywhere: fixed height, bottom-aligned, a cast shadow
   and a contact shadow; on hover the container lifts and the object rises.
3. The ranked pick: a tinted band, a rank disc, a job label, one hero number, a one-line
   verdict, a compact spec sheet, and "Add to wallet" where others put a buy button.
4. A card's anatomy in human units: transfer time, minimum, cap and shared allowance as
   small meters with plain-language pills, exact terms beside them.
5. "Reaches the same programmes": cards ranked by overlap, tagged Near-identical, Close or
   Partial, mentioning a better rate only where it is real.
6. Target blocks, "pick the thing you want" walls, and link rows that explain themselves.
7. Silent personalisation without an account: a tiny script reads the saved wallet before
   paint so a returning reader sees their own cards with no layout shift.
8. Tiles hide when they have nothing to say; totals carry honest captions.
9. Every number in prose comes from the engine; hero images are never lazy-loaded; phone
   browsing gets a proper filter sheet; entity pages carry computed stats, not thin lists.

## Engineering rules

- Static site (Next.js App Router). Interactivity is client-side islands over a
  prerendered page that already shows a sensible default state.
- One calculation engine, pure and tested (`src/lib/guide/calc/`). No UI code computes
  numbers on its own.
- State: a small wallet store persisted to `localStorage` and mirrored to the URL for
  sharing; no accounts, no server.
- Dependencies: prefer the platform (CSS, WAAPI, View Transitions). No UI kit.
- Performance: no layout shift from hydration; the instrument interactive quickly on a
  mid-range phone; optimised images; instrument code split from reading pages;
  third-party scripts after the page is interactive.
- Accessibility: full keyboard operation, visible focus, labelled controls, live regions
  for changing results, sufficient contrast on both surfaces, no information by colour
  alone.
- Indian number formatting (lakh grouping) everywhere.
- Copy: plain, specific, confident; no hype words; no em dashes; "programme".
- Never skip or weaken a test to get green. Keep lint, types, tests, the data build, the
  build and the smoke test passing.
