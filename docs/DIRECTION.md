# PointsMax direction: travel first, and it works (v5, December 2026)

v5 follows the owner's use of v4. The home page was the wallet, and a first-time visitor
saw cards that were not theirs and could not tell what the site was for; the wallet
object (a shelf, modelled on thelastspritz.com/shelf) had been removed; Changes and
Guides added little. The end goal is travel: what trip can my points pay for. Cards and
programmes are the means, for those who have points.

## The one job, and the pages that serve it

> See how far your card points can take you.

Each page has its own job (no page repeats another's):

| Path | What it answers |
| --- | --- |
| `/` | What is PointsMax, and where do I start? Nothing on it pretends to be the visitor's own data. |
| `/wallet` | My cards and their points, as an object; what those points become. Kept in this browser, shared by link. |
| `/cards`, `/cards/[slug]` | Should I get this card? Our rating, what it earns, fees, who can get it, where its points go. |
| `/programs`, `/programs/[slug]` | What is this programme, and which cards reach it? |
| `/compare` | Which of these two or three cards is better for me? |
| `/news` | What is new and what is changing for my cards' points. |
| `/banks`, `/banks/[slug]` | How one bank's transfers work. Footer and card pages. |
| `/money` | Where does my money go? The visitor's own bank statements as one page. India first; credit cards stay on their own pages. See [MONEY.md](MONEY.md). |
| Search (header, "/") | Take me to that card, programme, bank or news item. |
| `/how-we-check`, `/privacy`, `/terms` | Footer links only. Short. |

Header: the logo (to `/`), then Wallet, Money, Map, Cards, Programmes, Compare, News and the search
control. Removed: `/changes` (to `/news`), `/guides` and its articles (to `/news`, or the
programme a guide was about), `/kit`. Share links from v3 and v4 (`/?w=`) forward to
`/wallet?w=` with nothing lost. Next round: a trip finder (where can I go, on which dates,
for how many miles) replaces the home page's top block, and a map.

## Home (`/`): top to bottom

1. **The top block** (`HomeHero`, self-contained so a trip finder can replace it): "See
   how far your card points can take you." One sentence: the points on Indian cards can
   pay for flights and hotel stays; we show what they become, within each bank's limits.
   Then a start panel: "Start your wallet" and "See an example" for a new visitor; for a
   returning visitor, in the same box (same height, chosen before paint), their cards, the
   biggest figure their points make, "Open your wallet". Promise nothing not built.
2. **How it works**: three steps with small real pictures (card images, programme marks):
   add the cards you hold; see what your points become; send them towards your trip.
3. **Where to start**: the wallet (first, in jade), find or rate a card, explore the
   programmes, compare two cards, what's new; one line each.
4. **An example**, in a sunken dashed frame with an "Example" tag: 1,00,000 points on HDFC
   Infinia and what they become in four programmes a traveller knows, from the engine;
   "Try it with your own cards".
5. **What's new**: the next announced change and the two newest news items.

## The wallet (`/wallet`)

The object is the point of the page. The reader's cards (the banks' own images, at one
scale: a landscape card as wide as a portrait one is tall) stand on ledges against a wall,
each tucked a little behind the lip, with a contact shadow and a cast shadow tinted by the
material. Three materials: oak ledges on a chalk wall (default), walnut with a brass edge
on linen, brass rails on white marble; chosen with a small switch, kept in this browser
and applied before paint. Two cards a row on phones, three or four as the shelf widens;
the last row is completed with empty places, the first being "Add a card"; when the
cards fill their rows, "Add a card" sits under the shelf. Each card has its name and
points under the ledge. Picking a card lifts it and shows it in hand: large, its points
field (focused), bank, reach, alliances, where its points go furthest, a link to its
review, Remove, Put it back. Otherwise the panel lists the points on each card. Under
the object: what the points can become (the results list, filters, the Today / From
switch for an announced change, "Copy link"). Empty: the empty shelf, "Add your first
card", and a labelled example to load. A shared wallet opens read-only with "Make it
mine".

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
  what the reader's balance gets. Nothing else.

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
- **News** (replaces Changes): "Coming up" (announced changes from the data, soonest
  first: date and days away, the cards, the bank's words, and for rate changes a
  before-and-after table opened in place, with a points field that starts from the
  reader's balance) and "Recently" (dated news from `research/evidence/news.json`, newest
  first, in our own words, linking to its cards and programmes; sources stay in the
  file). Items about the reader's cards come first, under "For the cards in your wallet".
- **Banks**: a few sentences computed from the data (points currencies, partner groups and
  shared limits, transfer times, how many rates are reported, announced changes), the
  bank's cards, the programmes it reaches. `/cards?bank=` stays the filter.
- **Search**: one control in the header and the "/" key; a plain dialog with a field and a
  list, keyboard first, loaded on first use.

## Look

Minimal, crisp and numerate; the full system is `docs/DESIGN.md`. A light chalk canvas,
white panels for the things you use, ink text, jade as the one brand colour, Instrument
Sans for everything with tabular figures, hairlines first. No dark bands, gradients,
textures or ornaments, with one exception: the wallet object, whose wall, ledges and
shadows are made to look like a material (and stay light). Otherwise the card images are
the only pictures apart from the programmes' logos. Motion only where it tells the reader something: a card grows a little on hover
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
