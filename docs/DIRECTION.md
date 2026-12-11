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
| `/compare` | Which of these two or three cards is better for which programme, and what holding them together adds. |
| `/changes` | What banks have announced, when, and what it does to my points. |
| `/banks`, `/banks/[slug]` | How one bank's transfers work. |
| `/guides`, `/guides/[slug]` | A short answer to one question, with live figures. |
| Search (header, "/") | Take me to that card, programme, bank or guide. |
| `/how-we-check`, `/privacy`, `/terms` | Footer links only. Short. |

Header: the wordmark (links to `/`), then Cards, Programmes, Compare, Changes, Guides and
the search control. Banks is reached from the cards index, card pages and the footer. No
wallet button.

`/wallet` redirects to `/` (the query string survives, so old share links keep working).
`/kit` is deleted outright. v3 removed Compare, Changes, Banks and Guides; the owner asked
for them back, and v4 restored them at their old paths, each in the plain look with one
job. They are reached from the header and footer only: the home page does not link to
them.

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

- **Index:** every card as its image with its name, bank, points currency, rating, annual
  fee and how many programmes it reaches. Chips to filter by bank (`?bank=`), one search
  field, a sort control (rating, miles per Rs 100, annual fee, name), an "Add to wallet"
  control on each tile.
- **Card page:** the image, name, bank, points currency, "Add to wallet". Then the review:
  a summary (the PointsMax rating, annual fee, earning per Rs 100, what the card is good
  for), "What it earns" with a monthly-spend field and the year it gives, "Fees", "Who
  can get it" and "Perks". The rating measures one thing, turning spend into miles and
  hotel points; its method is on `/how-we-check`. A fact the bank does not state is said
  to be not stated. Then one table,
  "Where {points} go": programme, rate, limit, transfer time, with a points field above
  it that fills a "You get" column. If the card has an announced change: one notice with
  a Today / From switch that changes the table. If the card is reported closed to new
  applicants, one line. One line of links: "Compare with another card" and "How {bank}
  transfers work".

## Programmes

- **Index:** programmes grouped as Star Alliance, oneworld, SkyTeam, other airlines,
  hotels: emblem, name, number of cards.
- **Programme page:** emblem, name, alliance. One table, "Cards that transfer here": card
  image, name, rate, limit, transfer time, with an "I need [ ] miles" field that fills a
  "Points needed" column and sorts by it. Cards in the reader's wallet come first and say
  what the reader's balance gets. A link to the guide that covers the programme, if one
  does. Nothing else.

## The restored pages (v4): one job each

- **Compare** (`/compare?cards=a,b[,c]`): pick cards with the home page's picker (or start
  from a suggested pair). Per card: picture, name, a points field, and a facts list
  (bank, points, reach, alliances, usual limit; the card reviews add fees, earn rate and
  rating to it). Then "In short", a few sentences generated from the table, and one
  table: programme, then each card's rate, limit (where it differs from the card's usual
  one) and miles. "Better" marks the card that does better in a row (more miles when
  every card has points, else the better rate; never a reported rate over a confirmed
  one at the same rate); "Only this card" where one card reaches it. Filters: all, both
  reach, only each card.
- **Changes**: every announced change, soonest first: date and days away, the cards, the
  bank's words, and for rate changes a before-and-after table (partners grouped by rate,
  today and from the date) with one points field that fills each. Readers with an
  affected card in their wallet see those first. No countdowns.
- **Banks**: a few sentences computed from the data (points currencies, partner groups and
  shared limits, transfer times, how many rates are reported, announced changes), the
  bank's cards, the programmes it reaches. `/cards?bank=` stays the filter.
- **Guides**: nine articles. Headline, dated line, the short answer, text, the table the
  guide calls for (before and after, a ranked reach table with a target field, a family
  table, a limits table, or the checks), and where to read next. Prose may not type a
  number: every figure is a token filled from the engine, so a guide cannot go stale
  silently.
- **Search**: one control in the header and the "/" key; a plain dialog with a field and a
  list, keyboard first, loaded on first use.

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
