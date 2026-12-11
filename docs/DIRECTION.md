# PointsMax direction: less, and it works (December 2026)

This replaces the v2 direction. The v2 preview had too many pages and features that
added little, and a first-time visitor could not tell what the site was for. The
decisions: the wallet is the home page; only the core pages stay; cards are shown as
the real card images from the banks' own websites.

## The one job

> Add the cards you hold and your points. See the miles they become.

Every page must serve that sentence or go. If a block does not help someone add a card,
enter points, or read what they get, delete it. When unsure, delete.

## Site map (all of it)

| Path | What it answers |
| --- | --- |
| `/` | The wallet. My cards, my points, where they can go. |
| `/cards`, `/cards/[slug]` | Find a card; where one card's points go. |
| `/programs`, `/programs/[slug]` | Find a programme; which cards reach it and how many points it takes. |
| `/how-we-check`, `/privacy`, `/terms` | Footer links only. Short. |

Header: the wordmark (links to `/`), then "Cards" and "Programmes". Nothing else: no
search palette, no wallet button.

Removed, each with a permanent redirect: `/wallet` to `/` (the query string survives, so
old share links keep working), `/compare` to `/cards`, `/banks` to `/cards`,
`/banks/[slug]` to `/cards?bank=[slug]`, `/changes` to `/cards`, `/guides` and
`/guides/[slug]` to `/`. `/kit` is deleted outright.

## Home (`/`): top to bottom, nothing else

1. **One headline, one sentence.** "See where your card points can go." Then: "Add the
   cards you hold and your points. We show the miles they become in every airline and
   hotel programme, within each bank's limits. No account; it stays in this browser."
2. **Your cards.** The cards as real images in a row; under each, its name and a points
   field labelled with that card's points currency; a small remove control. The last
   tile is "Add a card", which opens a picker: one search field and a grid of card images
   grouped by bank. With an empty wallet the most common cards are shown inline so the
   first action is one tap, plus "Try an example".
3. **Where your points can go.** Appears once a card has points. A plain list: programme
   emblem and name, alliance, the miles you get (the biggest thing in the row, right
   aligned), and a small "from Axis Atlas at 1 : 2" line. Filter: All, Airlines, Hotels.
   Sorted by miles. A row opens in place to show, per card, the rate, the limit that held
   it back, the minimum and the transfer time, and a link to the programme page. When two
   cards reach the same programme the row shows the combined figure from the engine.
4. **A change notice, only when it applies.** If a held card has an announced change:
   one line ("Axis Atlas rates change on 1 Jan 2027, in 22 days") with a Today / From
   switch that recalculates the list.
5. **Share.** One small "Copy link" control. A shared wallet opens with a one-line note
   and "Make it mine".

No skies, decks, departure boards, boarding passes, materials, insight tiles,
suggestions, goals, walls of cards or programmes, guides or countdowns.

## Cards

- **Index:** every card as its image with its name, bank, points currency and how many
  programmes it reaches. Chips to filter by bank (`?bank=`), one search field, an "Add to
  wallet" control on each tile.
- **Card page:** the image, name, bank, points currency, "Add to wallet". One table,
  "Where {points} go": programme, rate, limit, transfer time, with a points field above
  it that fills a "You get" column. If the card has an announced change: one notice with
  a Today / From switch that changes the table. If the card is reported closed to new
  applicants, one line. Nothing else.

## Programmes

- **Index:** programmes grouped as Star Alliance, oneworld, SkyTeam, other airlines,
  hotels: emblem, name, number of cards.
- **Programme page:** emblem, name, alliance. One table, "Cards that transfer here": card
  image, name, rate, limit, transfer time, with an "I need [ ] miles" field that fills a
  "Points needed" column and sorts by it. Cards in the reader's wallet come first and say
  what the reader's balance gets. Nothing else.

## Look

Minimal, crisp and numerate; the full system is `docs/DESIGN.md`. A light chalk canvas,
white panels for the things you use, ink text, jade as the one brand colour, Instrument
Sans for everything with tabular figures, hairlines first. No dark bands, gradients,
textures or ornaments. The card images are the only pictures apart from the programmes'
logos. Motion only where it tells the reader something: a card grows a little on hover
and focus, a card image travels from a list to its page, a changed figure settles.
Everything must be excellent at 390 px wide. On phones a table becomes stacked rows; no
horizontal scrolling anywhere.

## Rules that have not changed

- Every number comes from the engine in `src/lib/guide/calc`. No invented facts, rupee
  values, award prices or apply links.
- Sources and evidence stay off the pages. Rows that are not confirmed by the bank keep
  the small "Reported" mark; unconfirmed rows show no figures.
- Static site, no account, wallet in the browser, share by link.
- Plain words. "Limit" rather than "cap" where it reads better.
- When a component, style, asset, script or test is no longer used, delete it.
