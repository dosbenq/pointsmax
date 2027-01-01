# PointsMax design (identity v4, December 2026)

Crisp, light and numerate. A chalk canvas, white surfaces for the things you use, one
jade brand colour, one typeface, figures that line up. The only pictures are the real
card images and the programmes' own logos. Nothing is decoration: no gradients, no dark
bands (the money pages have one dark block each, section 6), no textures, no ornaments, no motion that does not tell the reader something.

Code: `src/styles/tokens.css` (values), `src/styles/base.css` (primitives),
`src/components/shell/` (logo, header, footer). The v3 class and token names still work
and carry this look; use them, and add a new primitive here before inventing one in a page.

## 1. Logo

**The Route P.** A P drawn as one route: the stem rises, the bowl swings round, and a
separate point closes it. Points that travel. The dot of the i in the wordmark is the
same point, in jade. Set aside: two points on a rising arc (read as a generic connect icon), a card with an
arc (read as a padlock), the ratio colon in a tile (strong small, but says nothing).

| File (`public/brand/`) | Use |
| --- | --- |
| `logo-full.svg` | Jade mark, ink letters. The default on light surfaces. |
| `logo-full-reversed.svg` | White, mint point. On ink or photographs. |
| `logo-full-mono.svg` | One colour (ink). Print, stamps, one-colour places. |
| `logo-mark.svg`, `logo-mark-reversed.svg` | The mark alone (32-unit grid). |
| `logo-tile.svg` | White mark on a jade tile: favicon, app icon, avatars. |

- In React: `<Logo />` (`variant="mark"`, `tone="mono" | "reversed"`). Header 24 px high,
  22 px on phones; footer 18 px. Below 20 px use the mark or the tile, not the lockup.
- Clear space: the height of the point on every side. Never recolour the letters jade,
  never put the brand-tone lockup on a mid-tone, never add effects.
- Icons: `src/app/icon.tsx`, `apple-icon.tsx` (the tile) and `favicon.ico` (16, 32, 48).

## 2. Colour (all text pairs 4.5 : 1 or better)

| Token | Value | Use | On chalk |
| --- | --- | --- | --- |
| `--pm-bg` | `#F6F6F2` chalk | The page. | |
| `--pm-raised` | `#FFFFFF` | Panels, tables, fields, tiles, the picker, the footer. | |
| `--pm-sunken` | `#EDEEE8` | Wells behind card images, table heads, rate tokens. | |
| `--pm-fg` | `#121915` ink | Text, pressed chips. | 16.5 |
| `--pm-fg-soft` | `#3B4540` | Lead text, table cells. | 9.2 |
| `--pm-fg-muted` | `#5D6862` | Meta, labels, units (5.0 on sunken). | 5.3 |
| `--pm-rule` / `--pm-rule-strong` | `#E1E3DD` / `#C5CAC3` | Hairlines / button outlines. | |
| `--pm-field` | `#8C958F` | Field borders (3 : 1 on white). | |
| `--pm-brand` (= `--pm-accent`) | `#0A6A4E` jade | The action, links, the mark, focus. White on it 6.6. | 6.1 |
| `--pm-brand-strong` | `#07513B` | Hover, text on tints. | 8.6 |
| `--pm-brand-soft` / `--pm-brand-wash` | `#E2F1EA` / `#F0F7F3` | Held state, your rows / row hover. | |
| `--pm-brand-mint` | `#6FDDAF` | The point on dark; actions in the toast. 10.8 on ink. | |
| `--pm-warn` / `--pm-warn-soft` | `#835000` / `#FBF0D9` | Reported, changes ahead, limits that held points back. | 6.2 |
| `--pm-danger` / `--pm-danger-soft` | `#B42318` / `#FDECEA` | Errors, remove on hover. | 6.1 |

Jade appears where the reader can act or where the brand speaks; a screen should never
be mostly jade. Ink, not jade, marks a selected chip. Colours are "R G B" triplets:
`rgb(var(--pm-fg) / 0.5)`.

## 3. Type

One family: **Instrument Sans** (variable, weight 400 to 700, width 75 to 100),
self-hosted from `@fontsource-variable/instrument-sans`; static Medium and SemiBold WOFF in
`src/assets/og/` for the Open Graph images. Tabular lining figures are on for the whole
page, so every column of points lines up; Indian grouping comes from `formatNumber`.
The latin subset has no rupee sign; write "Rs" or let it fall back.

| Class | Size | Weight, tracking | Use |
| --- | --- | --- | --- |
| `pm-display` | 36 to 60 px, 1.02 | 600, -0.035 em, width 96 | The one headline of a page. |
| `pm-h1` | 30 to 44 px | 600, -0.03 em | Titles of card and programme pages. |
| `pm-h2` | 22 to 28 px | 600, -0.02 em | Sections. |
| `pm-h3` | 18 px | 600 | Small heads in panels. |
| `pm-lead` | 17 to 19 px, 1.55 | 400, soft ink | The sentence under a headline. |
| body | 16 px, 1.5 | 400 | |
| small / meta | 14 / 13 px | 400 to 500, muted | Meta lines, notes. |
| `pm-eyebrow` | 12 px | 600, +0.08 em, caps, muted | Group labels, table heads. |
| `pm-fig__n` | 22 to 26 px | 600, -0.025 em | The figure a row arrives at; unit in `pm-fig__unit`. |

## 4. Space, shape, elevation

- 4 px grid: `--pm-s-1` 4 to `--pm-s-8` 64. Sections `--pm-section` (40 to 64 px),
  gutters `--pm-gutter` (20 to 48 px), page 72rem, reading measure 40rem, header 64 px.
- Radius: 6 tags and rates, 10 fields, 14 panels, tables, notices and wells, 20 the picker
  and the card page's stage, pills for buttons and chips. Card images keep the ID-1
  corner (`--pm-r-card`).
- Elevation: hairline first. `--pm-e-0` (a 1 px ring) for panels at rest; `--pm-e-card`
  for a card resting on a surface; `--pm-e-lift` for a card under the pointer;
  `--pm-e-float` for things that float (picker, toast, tooltips, the menu sheet).

## 5. Motion (functional only)

`--pm-ease` (0.2, 0.7, 0.2, 1). Colour 150 ms; a card growing 260 ms; a card travelling
from a list to its page 350 ms (view transition); a changed figure settling 320 ms
(`pm-settle`, keyed on the value); a row or sheet opening 200 ms (`pm-reveal`).
Cards grow (translate -3 px, scale 1.04, a deeper shadow) on hover inside
`(hover: hover)` and on keyboard focus. Under reduced motion nothing moves; state
changes stay instant.

## 6. Components

| Primitive | Look |
| --- | --- |
| `pm-btn` | Jade pill, white text, 44 px (36 px with `pm-btn--sm`). The one action on a screen. `pm-btn--ink` for ink. |
| `pm-btn--quiet` | White pill with an outline; the alternative. `aria-pressed="true"` turns it ink. |
| `pm-textbtn`, `pm-link` | Jade text with a soft underline / ink text with a jade underline. |
| `pm-chips` + `pm-chip` | A wrapping row of 36 px pills; selected (`aria-pressed`, `aria-current`) is ink. `pm-chip__n` for a count. |
| `pm-tag` | A static label: sunken pill, 12 px; `--brand`, `--warn`. |
| `pm-input`, `pm-fieldlabel` | White, 10 px radius, 3 : 1 border, jade ring on focus. Search fields get the icon. `pm-input--num` right-aligns figures. |
| `pm-panel` | White, 14 px radius, hairline ring. Lists, tools bars, wallets. |
| `pm-notice` (`--warn`) | One line that matters, in a panel, led by a dot (jade, or amber for a change ahead). |
| `pm-table` | A white panel: quiet sunken head, hairline rows, jade wash on hover, figures right. Below 48rem each row is a stacked block (`data-head`, `data-label`); never a horizontal scroll. |
| `pm-ratio` | A rate, "1 : 2", as a small sunken token. |
| `pm-fig` | A row's figure: big number, small muted unit. |
| `pm-cardpic` + `pm-grow` | A card image in an ID-1 box with its own shadow; grows on hover and focus. |
| `pm-well` | The calm sunken stage a card sits on in tiles, so images of any size and shape (some are 250 px, some portrait) line up. |
| `pm-add` | "Add to wallet": white pill with a jade plus disc; jade tint when held. |
| `pm-status` | Reported (amber, broken ring) and Unconfirmed (muted, struck ring). |
| Toast | Ink pill at the bottom, mint actions. |

The money page (`components/money/money.css`, prefix `mo-`) adds patterns for figures over time:

| Pattern | Look |
| --- | --- |
| Four parts of a month | Blue is bills, rent and trips, amber is everyday, jade is invested, mint is left over (`--pm-m-*`), in that order, on every page. Amber and mint carry ink, never white. Every figure is also written in words and numbers. |
| `mo-hero-block` | The one dark block of a page, `--pm-hero`, 20 px corners: the page's figure, the month and its two arrows, and up to three figures under a hairline (`mo-glance`), each the way to its own page. The tokens turn over inside it, so text and focus rings stay readable. Never two on a page, and nothing dark below it. |
| `mo-ico` | A category's icon on its colour (`look.tsx`, `--pm-c-*`), the same on every page and always beside its name: this many colours cannot carry a meaning alone. |
| Flow (`mflow`) | What came in, flowing to the four parts and on to the biggest categories, as thick as the rupees. Pointing at a band says it in words. On phones it stops at the four parts. |
| Pace (`mpace`) | Everyday spending added up day by day, against the other months and the usual one. Pointing, dragging or the arrow keys read a day (`Scrub`, a real slider laid over the picture). |
| `mo-months` | Twelve columns that are also the month picker, in the parts' colours: what came in above the line and what went out below it, or only what went out. The chosen one is in full colour. |
| `mo-weeks` | The next six weeks as a line, a dot on each day something happens, as big as what leaves. |
| `mo-doors` | Up to three tinted cards that lead a figure on this page to a calculator or a card. |
| `mo-facts` | A tinted tile a fact. |
| `mo-grid` | The year, a square a day, Monday first. One hue: the less a day cost, the deeper the jade. Over the limit is `--pm-rule` grey, a gap in the run and never an alarm. A 52-week strip from 56rem, two 26-week halves below. Pointing previews a day, a click keeps it, and two buttons walk the days for keyboards. |
| `mo-cat` | A category: icon, name, amount, a 10 px bar in its colour and a tick at the usual month. Everyday and planned spending each have their own scale. |

Its spending and net worth pages (`components/money/portfolio.css`) add these.

| Pattern | Look |
| --- | --- |
| `mo-nav` | The way between the money pages: pills that stay under the header, the current one on `--pm-hero`, the two tools after a hairline, and one switch at the end that hides every amount on every page. One jade button adds a payment from any page. In a narrow window the row scrolls and the current pill is brought into view. |
| `mo-tabs` | On phones, the same menu as a bar at the bottom: Overview, Spending, a round jade button to add a payment, Net worth, and More, which opens the rest in a sheet (`mo-sheet`). Anything sticky at the bottom sits above `--mo-bar`. |
| `mo-blocks` | Net worth as one block cut into its parts (`--pm-w-*`), and under it how much is owed, hatched. |
| `mo-stats` | Up to four figures in one panel: label, figure, one muted line that says what it allows for. |
| `mo-inv` | A square a month, a row a year: the more put in, the deeper the jade. A month without is a quiet gap. |
| `mo-say` | One short answer with a figure in it, under a heading. Never how the page, the chart or the sum works: a label or a key does that, or the chart is redrawn. |

The overview (`components/money/today.css`) opens on today, not on the past:

| Pattern | Look |
| --- | --- |
| This month (`mn`) | The dark block says what is left and what that is a day. Under it a column a day: amber is spent, a mint dash is a day nothing was, hatched mint is what each day ahead can take, and the dashed line is an even month. On phones adding a payment comes before the picture. |
| One line (`mq`) | One field, three examples to tap, and what was understood shown back with its category before Add. |
| Worth a look (`ma`) | At most four rows, each one question with its answers as buttons. A payee is sorted by tapping a category. |
| The rest of the picture (`mz`) | Up to four things still missing, each with its one button. It leaves when they are all there, or when told to. |
| Goals (`mg`) | A ring a goal, and what a month gets there in time. |

The travel page (`components/money/travel/travel.css`, prefix `mt-`) puts the world on the dark block:
mint is a country been to, a paler India is home, an amber dot is a place on a trip. The line under
the map says what is pointed at and holds the one action for it. Every country can also be added by
name below. A trip's bar is blue for what was booked before and amber for what was paid there, the
same two colours as a month.

### The portfolio page's pictures (`components/money/viz/`)

This page may be louder than the rest of the site, because here the visitor's own money is the
picture. It has three rules. Every picture has a sentence above it that says what it shows, and
pointing at the picture rewrites that sentence. Every mark that stands for a holding opens that
holding. Nothing moves unless a month, a choice or a figure did.

Colour is data here and nowhere else on the site:

| Token | For |
| --- | --- |
| `--pm-up`, `--pm-down`, `--pm-flat` | A rise is jade, a fall is clay, little change is the colour of the page. Always with a sign or a word. |
| `--pm-k-shares`, `-equity`, `-mixed`, `-gold`, `-debt`, `-other`, `-cash` | The kind of holding, the same everywhere. Checked for colour-blind readers; gold and debt are pale, so they carry ink letters, never white. |

| Picture | Look |
| --- | --- |
| River (`mr`) | Each holding is a band as thick as its worth, from the window's edge to the page's column. Worth, Mix and Race are one picture that changes shape. Under it, what the market did each month. Pointing, dragging or the arrow keys walk the months. |
| Worth a look (`mf`) | Up to six findings, one for each holding, each with a small picture of its own kind. |
| Weave (`mw`) | A row a holding, a column a month, coloured by the month's move. A lens widens the months under the pointer until they can carry their figures. |
| Bubbles (`mb`) | Holdings gather with the ones they move with. The slider moves the market, and each shrinks or grows as it has tended to. |
| Swings (`ms`) | Each holding's part of the money, joined by a ribbon to its part of the ups and downs. |
| Purchases (`mu`) | A dot a purchase, by its day and by what it became. The line is a steady yearly rate and is dragged. |
| Pay (`my`) | The market's months in days of pay, over the flow of the pay itself down to the holding it bought. |
| Years (`mv`) | Two steps a year: what was added, and what the market did. |
| Levels (`ml`) | A level for each kind and a line to drag to where it should be. Hatching is the difference. |
| Tiles (`mt`) | Companies by size of stake, gathered by sector. Blue is held as shares, green through a fund. |
| A holding (`mh`) | Its price over what was paid: jade between them when ahead, clay when behind. Then its purchases, months, falls and company. |

Under `prefers-reduced-motion` every picture is drawn in its last state. On touch the first tap
reads and the second opens. The same figures are in tables at the foot of the page.

Page patterns: a page head (`pm-pagehead`: display, lead), then sections with an `pm-h2`.
A row with a figure: emblem, name over a muted meta line, the figure biggest on the right.
A card tile: well, name, one meta line, one action at the bottom.

## 7. Shell

- Header: sticky, chalk at 86 % with blur, a hairline. Logo, then the sections from
  `nav.ts` as pills (the current one is a white raised pill), then search on the right.
  An entry with `href: '/search'` in `MAIN_NAV` is drawn as the search control (a
  field-shaped link; an icon button on phones), not as a section.
- Up to three sections stay in the bar on phones; with more, below 64rem the sections
  fold into a "Menu" sheet (one row per section) and search stays beside it.
- Footer: white, the logo, "Rates checked", the footer links.

## 8. Open Graph

1200 x 630 on chalk: the logo top left, the kicker in a white pill top right, the title
in SemiBold with tight tracking, one line of facts, and the bank's own card image (or our
illustration) on the right. `src/lib/seo/og.tsx`.
