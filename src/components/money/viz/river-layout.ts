// Where everything in the river goes. Pure: the same holdings, laid out three
// ways, always as the same bands in the same order, so one can turn into another.

import type { Track } from '@/lib/money/insight'
import type { AssetId, Point } from '@/lib/money/portfolio'

export type View = 'worth' | 'mix' | 'race'

/** From the bed of the river up: what stays still at the bottom, what moves most on top. */
const BED: AssetId[] = ['cash', 'debt', 'gold', 'other', 'mixed', 'equity', 'shares']
export const bedOrder = (tracks: Track[]): Track[] => [...tracks].sort((a, b) => BED.indexOf(a.asset) - BED.indexOf(b.asset) || b.value - a.value || a.from - b.from)

export interface Band {
  key: string
  /** The lower and upper edge at every point, in pixels from the top. */
  low: number[]
  high: number[]
  /** The points it is drawn between. */
  from: number
  to: number
}

export interface Label {
  key: string
  y: number
  /** Where its band really ends, when the label had to move aside. */
  at: number
  thick: number
}

export interface RiverLayout {
  xs: number[]
  bands: Band[]
  labels: Label[]
  /** Lines across, for the race: a multiple and its height. */
  ticks: { times: number; y: number }[]
  top: number
  floor: number
}

export interface RiverSpace {
  /** The right end of the river, in pixels. */
  right: number
  top: number
  floor: number
  /** The words over its upper left corner, to be kept clear. */
  clear: { w: number; h: number }
}

export function riverLayout({ tracks, points, start, view, only, space }: { tracks: Track[]; points: Point[]; start: number; view: View; only: AssetId | null; space: RiverSpace }): RiverLayout {
  const { right, top, floor, clear } = space
  const times = points.map((p) => Date.parse(p.asOf))
  const last = points.length - 1
  const span = times[last] - times[start] || 1
  // One statement, given twice, has no time in it: its bands run from edge to edge.
  const flat = times[start] === times[times.length - 1]
  const xs = times.map((t, i) => (flat ? (i > start ? right : 0) : ((t - times[start]) / span) * right))
  const shown = (t: Track) => !only || t.asset === only
  const total = points.map((_, i) => tracks.reduce((n, t) => n + (shown(t) ? t.values[i] : 0), 0))
  const under = clear.h ? clear.h + 18 : top

  const bands = tracks.map((t): Band => ({ key: t.key, low: [], high: [], from: t.from, to: t.to }))
  const ticks: RiverLayout['ticks'] = []

  if (view === 'race') {
    // Growth on a ratio scale: doubling is the same height wherever it happens.
    const lines = tracks.map((t) => {
      const base = Math.max(t.from, start)
      const price = t.prices[base]
      return points.map((_, i) => {
        const q = t.prices[Math.min(t.to, Math.max(base, i))]
        return price && q ? Math.log(q / price) : 0
      })
    })
    const inside = lines.flatMap((l, b) => (shown(tracks[b]) ? l.slice(start) : []))
    const [lowest, highest] = [Math.min(-0.05, ...inside), Math.max(0.1, ...inside)]
    const place = (v: number) => floor - 10 - ((v - lowest) / (highest - lowest)) * (floor - under - 14)
    for (const n of [0.25, 0.5, 1, 1.5, 2, 3, 5, 8, 12]) if (Math.log(n) >= lowest && Math.log(n) <= highest) ticks.push({ times: n, y: place(Math.log(n)) })
    bands.forEach((b, k) => {
      const half = shown(tracks[k]) ? 1.25 : 0
      for (let i = 0; i <= last; i++) {
        const y = place(lines[k][i])
        b.low.push(y + half)
        b.high.push(y - half)
      }
      b.from = Math.max(b.from, start)
    })
  } else {
    let scale = (floor - top) / Math.max(1, ...total.slice(start))
    // Where the words sit, the river stays below them.
    for (let i = start; i <= last; i++) if (xs[i] < clear.w + 28 && total[i]) scale = Math.min(scale, (floor - under) / total[i])
    for (let i = 0; i <= last; i++) {
      let y = floor
      const unit = view === 'mix' ? (total[i] ? (floor - under) / total[i] : 0) : scale
      bands.forEach((b, k) => {
        b.low.push(y)
        y -= shown(tracks[k]) ? tracks[k].values[i] * unit : 0
        b.high.push(y)
      })
    }
  }

  const ends = bands.flatMap((b, k): Label[] => {
    if (!shown(tracks[k]) || b.to < last) return []
    const y = (b.low[last] + b.high[last]) / 2
    return b.low[last] > b.high[last] ? [{ key: b.key, y, at: y, thick: b.low[last] - b.high[last] }] : []
  })
  return { xs, bands, labels: spaced(ends, view === 'worth' ? top + 8 : under, floor - 4, view === 'race'), ticks, top: view === 'worth' ? top : under, floor }
}

/** Moves labels just far enough apart to be read, keeping their order. Too many for the height, and some give way: the thinnest, or in a race the ones in the middle. */
function spaced(labels: Label[], top: number, floor: number, race: boolean): Label[] {
  const gap = 17
  let list = [...labels].sort((a, b) => a.y - b.y)
  const room = Math.max(0, Math.floor((floor - top) / gap))
  if (list.length > room) {
    const half = Math.ceil(room / 2)
    const kept = race ? [...list.slice(0, half), ...list.slice(list.length - (room - half))] : [...list].sort((a, b) => b.thick - a.thick).slice(0, room)
    list = list.filter((l) => kept.includes(l))
  }
  for (let pass = 0; pass < 240; pass++) {
    let moved = false
    for (let i = 1; i < list.length; i++) {
      const lap = gap - (list[i].y - list[i - 1].y)
      if (lap > 0.1) {
        list[i - 1] = { ...list[i - 1], y: list[i - 1].y - lap / 2 }
        list[i] = { ...list[i], y: list[i].y + lap / 2 }
        moved = true
      }
    }
    if (list.length) {
      const [over, below] = [top - list[0].y, list.at(-1)!.y - floor]
      if (over > 0) list[0] = { ...list[0], y: top }
      if (below > 0) list[list.length - 1] = { ...list.at(-1)!, y: floor }
    }
    if (!moved) break
  }
  return list
}
