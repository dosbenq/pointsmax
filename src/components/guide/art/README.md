# PointsMax art

Original visual assets for v2, "the departures hall at dusk": the wallet materials, programme emblems, the dusk sky, flight paths, boarding-pass ornaments, split-flap tiles, icons, chart ornaments, card backs and deck, graded photography, spot illustrations. Everything here is ours: no real logos, liveries, card artwork, network marks or official wording.

Self-contained: each piece imports its own stylesheet; no dependencies beyond React. All class names start with `pma-`. Nothing here creates a route. `Gallery.tsx` renders everything with usage snippets: mount it on the kit page.

## Tokens

Every stylesheet reads the foundation's tokens through CSS variables with fallbacks, so the art looks right alone and adopts the theme when the foundation defines them:

| Variable | Fallback | Use |
| --- | --- | --- |
| `--pm-paper` | `#F7F2EA` | Paper surface, light ink on Night |
| `--pm-ink` | `#1E1A16` | Ink on Paper |
| `--pm-terracotta` | `#A13F1D` | Accent on Paper |
| `--pm-night` | `#14110E` | Night surface |
| `--pm-amber` | `#E9B872` | Accent on Night |
| `--pm-aubergine` | `#3B2238` | Dusk depth |
| `--pm-indigo` | `#1C1B33` | Upper sky |
| `--pm-ease` | `cubic-bezier(.2,.7,.2,1)` | UI easing |
| `--font-g-display`, `--font-g-text` | Georgia, system-ui | Fraunces and Inter from `fonts.ts` |

Light comes from the upper left in every piece; shadows fall down and right, tinted, never pure black.

## Exports

Import from the file paths below (there is no barrel, so pages only pull what they use).

### `wallet/WalletSurface.tsx` (client)
- `WalletSurface({ material, count, children, names?, label?, instant?, frame?, className?, style? })`: the physical wallet. `children(slot)` renders each card into a card-shaped box (ISO ratio, same size for all); `slot = { index, wide, narrow }` with geometry per breakpoint. Cards stand in rows (up to 4 per row from 560px of the wallet's own width, 2 below), their lower part tucked behind a lip; each card gets a tinted cast shadow and a contact shadow; a hovered or focused card lifts 7%. `names` adds a name tab above each card on hover and keyboard focus (room is kept above the top row, so it is never clipped). `count` 0 draws the empty wallet with debossed ghost slots; a part-filled row keeps its lip and shows a ghost slot ("room for another card"). Changing `material` cross-fades the scene (420ms, opacity only); cards never move. `frame` fixes the aspect (e.g. `1200/630`) with the scene centred.
- `WalletMaterialSwitch({ value, onChange, tone? })`: a radio group of swatch chips (native arrow-key behaviour, selection shown by weight and outline as well as colour).
- `WalletSwatch({ material, size? })`: the round swatch alone.
- `placeVars(wide, narrow, extra?)`: CSS variables that position anything on the scene at both breakpoints (class `pma-wb`).

### `wallet/materials.ts`
- `walletMaterials`: id, name, description, `holds`, palette (ground, object, edge, accent, ink), surface it suits, light direction, texture files, `backdrop` (the baked lit surface) and `poster` (1200x630 JPEG of the material holding four example cards; WebP beside it).
- `WALLET_MATERIAL_IDS`: `tan-leather`, `black-saffiano`, `walnut-tray`, `marble-stand`, `aubergine-travel`.
- `sceneParts(material, count)`: the parts a material draws (panel, lips, contact shadows, ghost slots) per breakpoint.

### `wallet/geometry.ts`
- `walletLayout(count, 'wide' | 'narrow')`, `walletLayouts(count)`: slot rects (percent of the scene), rows with their lip rects, the object bounds and the scene's aspect ratio. Pure; one geometry for all materials.
- `WALLET_WIDE_MIN` (560), `WALLET_MAX_CARDS` (8), `CARD_RATIO` (1.586).

### `emblems/ProgrammeMark.tsx`
- `ProgrammeMark({ slug, size?, tone?, kind?, detail?, label?, className?, style? })`: the emblem for a programme slug. Airlines: a roundel with a swept tail fin; hotels: an arched tablet with a doorway; unknown slugs: a fallback by `kind`. Under 40px it draws a bolder small-size version; above, an enamel finish. Decorative unless `label` (true = programme name). Inline SVG, 1 to 3 KB; pass `style={{ viewTransitionName }}` for shared-element transitions.
- `markSpec(slug, kind?)`: colours, kind and motif (to tint UI around a mark).
- `MARK_SLUGS`.
- `emblems/ProgrammeMarkSheet.tsx`: `ProgrammeMarkSheet({ tone?, sizes?, fallbacks? })`, the contact sheet.
- Data: `emblems/marks.data.json` (palette and motif per slug, with a note on what it evokes). Static files: `public/art/marks/<slug>.svg`.

### `sky/DuskSky.tsx` (client)
- `DuskSky({ variant?, intensity?, sun?, parallax?, enhance?, still?, as?, className?, style?, children? })`: the Night sky. `hero` (sun on the horizon, airfield silhouette, approach lights, a crossing aircraft light), `panel` (glow from below, for instrument panels), `band` (a short strip). Give it a height. `enhance` adds WebGL clouds after first paint when the device can afford it (4+ cores, 4+ GB, no Save-Data) and backs off if frames run long. Pauses off-screen and in hidden tabs; static under reduced motion or `still`.
- `DUSK_POSTERS`: static images (`hero1440`, `hero390`, `panel1440`, `og` 1200x630 JPEG) for no-JS fallbacks and Open Graph.

### `flight/FlightArt.tsx`
- `PathArc({ width, height, from, to, lift?, tone?, nodes?, marker?, play?, duration?, delay?, loop?, flow?, active?, children? })`: one dashed arc with nodes and a marker flying along it (CSS motion path). Drawn 1:1 in pixels. `children` are overlaid for your card and emblem.
- `PathFan({ ..., to: [{ key, x, y }], active?: string[], stagger? })`: one origin to many destinations.
- `Marker({ kind: 'plane' | 'dot' | 'spark', size?, tone? })`: the glyph alone (points right).
- `arcPath(a, b, lift?)`: the SVG path, for your own drawing.

### `pass/PassOrnaments.tsx` and `pass/pass.css`
- `Barcode({ value, width?, height?, vertical? })`: a decorative strip, deterministic from a string, never scannable, always aria-hidden. `barcodeBars(value)` gives the bars.
- `Microtext({ text?, repeat? })`, `MicroFrame({ text? })`: tiny repeated text on an edge or all four edges. Keep the text ours.
- `PerfLine({ horizontal? })`: the punched hole line at `--pma-stub`.
- Classes (combine on one element; masks cut real holes, so they work on any background): `pma-notch` (top and bottom notches at `--pma-stub`, default 72%), `pma-notch--h` (left and right notches), `pma-cut-round`, `pma-cut-chamfer`, `pma-cut-scallop` (corner variants, radius `--pma-r`), `pma-edge-tear` (serrated right edge), `pma-paper` (card-stock texture; `data-tone="night"` for dark stock). Variables: `--pma-stub`, `--pma-notch` (9px), `--pma-r` (14px), `--pma-hole` (2.2px), `--pma-gap` (7px).

### `board/FlipTile.tsx` (client)
- `FlipTile({ value, size?, tone?, duration?, delay?, freeze?, from?, wide? })`: one split-flap tile; changing `value` flips it (two rotateX halves). `freeze` (0 to 1) shows it mid-flip for static art. Presentational: no accessible text.
- `FlipBoard({ text, length?, size?, tone?, stagger?, label?, wide? })`: a row of tiles with `role="img"` and a label; staggers right to left.
- Numeral guide in `board/board.css`: Inter 600 tabular lining figures on tiles, Fraunces tabular for hero figures, lakh grouping with narrow comma tiles, never animate width.

### `icons/Icon.tsx`
- `Icon({ name, size?, strokeWidth?, label? })` and 38 named components (`IconCard`, `IconWallet`, `IconPoints`, `IconMiles`, `IconAirline`, `IconHotel`, `IconTransfer`, `IconCap`, `IconShared`, `IconCalendar`, `IconChange`, `IconWarning`, `IconToday`, `IconFuture`, `IconCompare`, `IconTarget`, `IconRoute`, `IconSearch`, `IconFilter`, `IconSort`, `IconAdd`, `IconRemove`, `IconShare`, `IconLink`, `IconInfo`, `IconCheck`, `IconReported`, `IconUnconfirmed`, `IconBank`, `IconArrowRight`, `IconArrowLeft`, `IconArrowUp`, `IconArrowDown`, `IconArrowUpRight`, `IconChevronRight`, `IconChevronDown`, `IconMenu`, `IconClose`). The named components tree-shake; `Icon` pulls the set (about 4 KB). 24 grid, 1.5 stroke, round caps, `currentColor`. Decorative unless `label`.
- `ICON_NAMES`, `IconName`; raw markup in `icons/paths.ts`.

### `ornaments/ChartOrnaments.tsx`
- `RingCap({ cx, cy, r, angle, thickness, color?, tone? })`: a bead end-cap for a donut segment (an SVG `<g>` for inside the Donut's svg).
- `RingTicks({ cx, cy, r, count?, major?, length?, tone? })`: a tick bezel around a ring.
- `TickRule({ width, ticks?, major?, height?, tone? })`: a fine ruler under bars or cap meters.
- `SparkDivider({ width?, seed?, tone? })`: a sparkline-shaped divider ending in a ring. Never data.
- `TileCorners({ tone?, size?, inset? })`: viewfinder corners inside a positioned StatTile.
- `polar(cx, cy, r, deg)`: helper (0 deg at 12 o'clock, clockwise).

### `cards/CardExtras.tsx`
- `CardBack({ slug })`: the back face (signature strip, abstract hologram, embossed chip, fine-print bars; no marks, no text). Cards without art get `_generic`. `cardBackSrc(slug)`, `cardFrontSrc(slug)`.
- `CardSheen({ finish: 'gloss' | 'metal' | 'matte' })`: specular overlay inside a card; follows `--pma-sheen-x` and `--pma-sheen-y` (0 to 100) set by CardObject in a rAF.
- `CardDeck({ slugs, width?, spread?, sheen?, label?, renderOver? })`: cards fanned from a pivot below.
- Flip helper classes: `.pma-flipcard` (set `data-flipped`) > `.pma-flipcard__inner` > `.pma-flipcard__front`, `.pma-flipcard__back`.

### `photos/DuskPhoto.tsx`
- `DuskPhoto({ name, variant?, alt, priority? })`: a graded photo with its blurred placeholder underneath. Variants: `wide` 16:9, `ultra` 21:9, `tall` 9:16, `duo-night`, `duo-paper`, or `auto` (`<picture>`: tall on phones, ultra on wide screens).
- `duskPhotos`: the manifest (files, bytes, intended use, placeholder per photo). Files in `public/art/photos/`.

### `spots/Spots.tsx`
- `Spot({ name, size?, tone?, label? })`: `empty-wallet`, `no-matches`, `nothing-changing`, `not-found` (a slow holding pattern), `error`. `SPOT_NAMES`.
- `Skeleton({ tone?, radius?, style? })`: a shimmering placeholder block, both surfaces.

### `Gallery.tsx` (client)
- `Gallery()`: every piece, with names and snippets, plus true-size poster frames (`[data-poster]`). `EXAMPLE_CARDS`.

## Files and generators

| What | Where | Regenerate |
| --- | --- | --- |
| Emblems | `emblems/marks.data.json` -> `emblems/marks.generated.ts`, `public/art/marks/*.svg` | `npm run art:marks` (`--check` to verify) |
| Card backs | `public/art/card-backs/*.svg` (from `../cardArt.json`) | `npm run art:card-backs` |
| Wallet textures | `public/art/wallet/tex-*.webp` (greyscale, seamless) | `npm run art:wallet-textures` |
| Wallet backdrops | `public/art/wallet/bg-*.webp` (lit surfaces) | `npm run art:wallet-backdrops` |
| Photos | `public/art/photos/*.webp`, `manifest.json` (copied beside `DuskPhoto`) | `npm run art:photos` |
| Posters | `public/art/wallet/poster-*.{webp,jpg}`, `public/art/sky/*.{webp,jpg}` | `npm run art:posters -- <url of a page rendering Gallery>` (needs Playwright in the environment) |

## Do and don't

- Do give `DuskSky` a height and put content in its children; use `variant="panel"` behind instrument panels so text stays readable.
- Do use `enhance` only on the home hero; the CSS sky is the default everywhere else.
- Do keep emblems decorative next to the programme name; pass `label` when the emblem stands alone.
- Do drive `CardSheen` and the wallet's hover from transforms and CSS variables only.
- Don't scale `PathArc` with CSS: it draws 1:1 so the motion path matches; change `width`/`height` instead.
- Don't put real bank, network, airline or hotel names in `Microtext`, and never make a barcode look scannable.
- Don't animate the wallet's textured parts; only opacity (material cross-fade) and the card's transform move.
- Don't add new emblem motifs that resemble a real mark: no birds, flowers, globes, sails, letters or ribbons.
- Reduced motion: every piece has a calm static state (sky frozen, markers at rest at their destination, tiles change at once, no shimmer).
