// The weave: a row for each holding, a column for each month, and a lens that
// opens the months and the row under the pointer. Drawn on a canvas, because
// the lens moves every cell on every frame.

import { calm, css, moveRgb, sharp, type Paint } from './kit'

export interface WeaveRow {
  key: string
  /** The move in each column; null where there is none. */
  rates: (number | null)[]
  /** Held in this column, though its first month has no move to show. */
  held: boolean[]
  /** A purchase worth marking: not one that comes every month. */
  bought: boolean[]
  /** Space above it, between one kind and the next. */
  gap: number
}

export interface WeaveSpot {
  row: number
  col: number
}

/** A move that gets the whole colour. */
export const FULL_MOVE = 0.13

/** Where n cells begin when the one at `centre` is opened to about `wanted` and the rest make room. */
function opened(n: number, space: number, centre: number, much: number, wanted: number, reach: number): number[] {
  const usual = space / n
  const spreadOut = reach * Math.sqrt(Math.PI)
  const k = wanted > usual ? Math.max(0, (wanted * n - space) / Math.max(space * 0.25, space - wanted * spreadOut)) * much : 0
  const sizes = Array.from({ length: n }, (_, i) => 1 + k * Math.exp(-(((i + 0.5 - centre) / reach) ** 2)))
  const whole = sizes.reduce((a, b) => a + b, 0)
  const at = [0]
  for (const s of sizes) at.push(at.at(-1)! + (s / whole) * space)
  return at
}

/** The centre that puts the lens under the pointer, once every cell has moved for it. */
function under(p: number, n: number, space: number, much: number, wanted: number, reach: number): number {
  let [low, high] = [0, n]
  for (let i = 0; i < 18; i++) {
    const mid = (low + high) / 2
    const at = opened(n, space, mid, much, wanted, reach)
    const j = Math.min(n - 1, Math.floor(mid))
    if (at[j] + (at[j + 1] - at[j]) * (mid - j) < p) low = mid
    else high = mid
  }
  return (low + high) / 2
}

export class WeavePainter {
  private rows: WeaveRow[] = []
  private w = 0
  private h = 0
  private pointer: { x: number; y: number } | null = null
  private open = 0
  private cx = 0
  private cy = 0
  private frame = 0
  private born = 0
  private order: number[] = []
  private tops: number[] = []

  /** `placed` hears where every row now is, so its name can move with it. */
  constructor(private canvas: HTMLCanvasElement, private paint: Paint, private placed: (tops: number[], heights: number[], cols: number[]) => void) {}

  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  show(rows: WeaveRow[], w: number, h: number) {
    const known = new Map(this.rows.map((r, i) => [r.key, this.tops[i]]))
    this.rows = rows
    this.tops = rows.map((r) => known.get(r.key) ?? NaN)
    this.w = w
    this.h = h
    this.wake()
  }

  /** Draws the weave in, a month at a time, the first time it is seen. */
  enter() {
    if (!this.born) this.born = performance.now()
    this.wake()
  }

  move(p: { x: number; y: number } | null) {
    this.pointer = p
    this.wake()
  }

  private wake() {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick)
  }

  private lay(): { cols: number[]; tops: number[]; heights: number[] } {
    const n = this.rows[0]?.rates.length ?? 0
    const gaps = this.rows.reduce((a, r) => a + r.gap, 0)
    const cols = opened(n, this.w, this.cx, this.open, Math.min(56, this.w / 5), 1.5)
    const rows = opened(this.rows.length, this.h - gaps, this.cy, this.open, 34, 0.75)
    let gap = 0
    const tops = this.rows.map((r, i) => rows[i] + (gap += r.gap))
    return { cols, tops, heights: this.rows.map((_, i) => rows[i + 1] - rows[i]) }
  }

  spot(x: number, y: number): WeaveSpot | null {
    const { cols, tops, heights } = this.lay()
    const col = cols.findIndex((c, i) => x >= c && x < (cols[i + 1] ?? -1))
    const row = tops.findIndex((t, i) => y >= t - 1 && y < t + heights[i] + 1)
    return col < 0 || row < 0 ? null : { row, col }
  }

  box({ row, col }: WeaveSpot): { x: number; y: number; w: number; h: number } {
    const { cols, tops, heights } = this.lay()
    return { x: cols[col], y: tops[row], w: cols[col + 1] - cols[col], h: heights[row] }
  }

  private tick = (time: number) => {
    this.frame = 0
    const n = this.rows[0]?.rates.length ?? 0
    if (!n || !this.w) return
    let busy = false
    const goal = this.pointer ? 1 : 0
    const ease = calm() ? 1 : 0.2
    if (this.pointer) {
      const gaps = this.rows.reduce((a, r) => a + r.gap, 0)
      // The gaps between kinds are not rows: take them out before looking for the row.
      const { tops, heights } = this.lay()
      const row = tops.findIndex((t, i) => this.pointer!.y < t + heights[i] + 1)
      const passed = this.rows.slice(0, (row < 0 ? this.rows.length : row) + 1).reduce((a, r) => a + r.gap, 0)
      const x = under(this.pointer.x, n, this.w, 1, Math.min(56, this.w / 5), 1.5)
      const y = under(this.pointer.y - passed, this.rows.length, this.h - gaps, 1, 34, 0.75)
      if (this.open < 0.02) [this.cx, this.cy] = [x, y]
      this.cx += (x - this.cx) * (calm() ? 1 : 0.42)
      this.cy += (y - this.cy) * (calm() ? 1 : 0.42)
      if (Math.abs(x - this.cx) > 0.01 || Math.abs(y - this.cy) > 0.01) busy = true
    }
    if (Math.abs(goal - this.open) > 0.004) {
      this.open += (goal - this.open) * ease
      busy = true
    } else this.open = goal
    const place = this.lay()
    // Rows slide to a new order.
    place.tops.forEach((t, i) => {
      const was = this.tops[i]
      if (Number.isNaN(was) || calm() || this.open > 0.1 || Math.abs(t - was) < 0.4) this.tops[i] = t
      else {
        this.tops[i] = was + (t - was) * 0.17
        busy = true
      }
    })
    if (this.born && time - this.born < 1100) busy = true
    this.draw(place.cols, this.tops, place.heights, calm() ? 1 : this.born ? Math.min(1, (time - this.born) / 1000) : 0)
    this.placed(this.tops, place.heights, place.cols)
    if (busy) this.wake()
  }

  private draw(cols: number[], tops: number[], heights: number[], shown: number) {
    const c = sharp(this.canvas, this.w, this.h)
    if (!c) return
    const p = this.paint
    c.clearRect(0, 0, this.w, this.h)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const family = getComputedStyle(this.canvas).fontFamily
    const front = shown * (cols.length + 10)
    this.rows.forEach((r, i) => {
      r.rates.forEach((rate, j) => {
        const seen = Math.min(1, Math.max(0, (front - j) / 10))
        if (!r.held[j] || !seen) return
        const [x, w, y, h] = [cols[j], cols[j + 1] - cols[j], tops[i], heights[i]]
        const g = Math.min(1, w * 0.12)
        c.globalAlpha = seen
        c.beginPath()
        c.roundRect(x + g / 2, y + 0.75, Math.max(1, w - g), h - 1.5, Math.min(4, w * 0.16))
        const rgb = rate === null ? p.flat : moveRgb(p, rate, FULL_MOVE)
        c.fillStyle = css(rgb, rate === null ? 0.55 : 1)
        c.fill()
        if (rate !== null && w > 33 && h > 15) {
          const dark = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] < 138
          c.globalAlpha = seen * Math.min(1, (w - 33) / 8)
          c.fillStyle = dark ? 'white' : css(p.ink)
          c.font = `600 ${h > 24 ? 13 : 11}px ${family}`
          const n = Math.abs(rate * 100).toFixed(Math.abs(rate) < 0.1 ? 1 : 0)
          c.fillText(`${Number(n) === 0 ? '' : rate < 0 ? '−' : '+'}${n}`, x + w / 2, y + h / 2 + 0.5)
        } else if (r.bought[j]) {
          c.fillStyle = css(p.ink, 0.9)
          c.beginPath()
          c.arc(x + w / 2, y + h / 2, Math.min(2.2, w * 0.2), 0, Math.PI * 2)
          c.fill()
        }
        if (r.bought[j] && w > 33) {
          c.globalAlpha = seen
          c.fillStyle = css(p.ink)
          c.beginPath()
          c.arc(x + 7, y + 7, 2.2, 0, Math.PI * 2)
          c.fill()
        }
      })
    })
    c.globalAlpha = 1
  }
}
