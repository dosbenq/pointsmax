/**
 * Wallet slot geometry. Pure and deterministic, shared by every material so that switching
 * material never moves a card: only the scene around the cards changes.
 *
 * Cards stand in rows, like objects on a shelf: every card has the same size, the lower part of
 * each card is tucked behind its row's lip (a pocket edge, a ledge, a brass rail), and each row's
 * lip runs the full width of the grid even when the row is not full ("room for another card").
 * Wide (560px of the wallet's own width and up): up to 4 per row. Narrow: 2 per row.
 *
 * Coordinates are percentages of the scene: x and width of its width, y and height of its height.
 * The scene's aspect ratio depends on the number of rows (WalletLayout.aspect).
 */

export type WalletBreakpoint = 'wide' | 'narrow'

/** Container width in px from which the wide layout is used. */
export const WALLET_WIDE_MIN = 560
/** Most cards a layout places. More are ignored by the scene. */
export const WALLET_MAX_CARDS = 8
/** ISO card proportions (85.60 x 53.98 mm). */
export const CARD_RATIO = 1.586

/** Nominal scene units per breakpoint. Only ratios matter. */
// mx, my: scene edge to the object; px: object edge to cards; ptop: room above the top row (the
// name tab lives there); pbottom: below the last lip.
const SPEC = {
  wide: { w: 1000, cardW: 170, gap: 30, mx: 72, my: 46, px: 40, ptop: 48, pbottom: 26, tuck: 0.2, lipH: 26, rowGap: 40 },
  narrow: { w: 390, cardW: 148, gap: 16, mx: 22, my: 24, px: 15, ptop: 36, pbottom: 14, tuck: 0.15, lipH: 17, rowGap: 26 },
} as const

export interface Rect {
  /** Left edge, % of scene width. */
  x: number
  /** Top edge, % of scene height. */
  y: number
  /** Width, % of scene width. */
  w: number
  /** Height, % of scene height. */
  h: number
}

export interface SlotGeometry extends Rect {
  /** Rotation in degrees (small, deterministic, for life). */
  rot: number
  /** Stacking order. A row's cards sit at 10 + 4 * row; its contact shadows +1, its lip +2. */
  z: number
  /** Row (from the top) and position in the row (from the left). */
  row: number
  col: number
  /** Top of the lip that covers the card's lower part, % of scene height. */
  lipY: number
}

export interface RowGeometry extends Rect {
  /** The lip (pocket edge, ledge or rail) across this row, % units. */
  lip: Rect
  /** Indexes of the slots in this row. */
  slots: number[]
}

export interface WalletLayout {
  breakpoint: WalletBreakpoint
  count: number
  /** Scene width / height. */
  aspect: number
  /** Nominal scene size. */
  scene: { w: number; h: number }
  slots: SlotGeometry[]
  rows: RowGeometry[]
  /** The grid's bounds (all rows), % units: the area an object (panel, tray) should frame. */
  grid: Rect
}

const r2 = (v: number) => Math.round(v * 100) / 100
const TILT = [-0.6, 0.4, -0.25, 0.55, -0.45, 0.3, -0.5, 0.2]

/** Where up to eight cards stand, for a breakpoint. With 0 cards, the layout for one empty row. */
export function walletLayout(count: number, breakpoint: WalletBreakpoint): WalletLayout {
  const n = Math.max(0, Math.min(WALLET_MAX_CARDS, Math.floor(count)))
  const s = SPEC[breakpoint]
  const cardH = s.cardW / CARD_RATIO
  // Wide: one row up to 4 cards; 5 to 8 split evenly over two rows. Narrow: 2 per row.
  const perRow = breakpoint === 'wide' ? (n <= 4 ? Math.max(1, n) : Math.ceil(n / 2)) : Math.min(2, Math.max(1, n))
  const rowsN = Math.max(1, Math.ceil(n / perRow))
  const cols = perRow
  const gridW = cols * s.cardW + (cols - 1) * s.gap
  const visible = cardH * (1 - s.tuck)
  const rowPitch = visible + s.lipH + s.rowGap
  const top0 = s.my + s.ptop
  const H = top0 + rowsN * (visible + s.lipH) + (rowsN - 1) * s.rowGap + s.pbottom + s.my
  const W = s.w
  const x0 = (W - gridW) / 2
  const px = (v: number) => r2((v / W) * 100)
  const py = (v: number) => r2((v / H) * 100)

  const slots: SlotGeometry[] = []
  const rows: RowGeometry[] = []
  for (let r = 0; r < rowsN; r++) {
    const top = top0 + r * rowPitch
    const lipTop = top + visible
    const ids: number[] = []
    for (let c = 0; c < perRow; c++) {
      const i = r * perRow + c
      if (i >= n) break
      ids.push(i)
      slots.push({
        x: px(x0 + c * (s.cardW + s.gap)),
        y: py(top),
        w: px(s.cardW),
        h: py(cardH),
        rot: n === 1 ? 0 : TILT[i % TILT.length],
        z: 10 + 4 * r,
        row: r,
        col: c,
        lipY: py(lipTop),
      })
    }
    const lipPad = s.px * 0.55
    rows.push({
      x: px(x0),
      y: py(top),
      w: px(gridW),
      h: py(visible + s.lipH),
      lip: { x: px(x0 - lipPad), y: py(lipTop), w: px(gridW + 2 * lipPad), h: py(s.lipH) },
      slots: ids,
    })
  }
  return {
    breakpoint,
    count: n,
    aspect: r2(W / H) || 1,
    scene: { w: W, h: Math.round(H) },
    slots,
    rows,
    grid: { x: px(x0 - s.px), y: py(s.my), w: px(gridW + 2 * s.px), h: py(H - 2 * s.my) },
  }
}

/** Both breakpoints at once, as WalletSurface uses them. */
export function walletLayouts(count: number): Record<WalletBreakpoint, WalletLayout> {
  return { wide: walletLayout(count, 'wide'), narrow: walletLayout(count, 'narrow') }
}
