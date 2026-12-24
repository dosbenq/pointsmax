// Draws the river on a canvas and moves it from one layout to the next. Kept
// out of React: a morph touches a thousand shapes a frame.

import { calm, clamp, css, mixRgb, settle, sharp, slopes, type Paint, type Rgb } from './kit'
import type { RiverLayout } from './river-layout'

export interface RiverScene {
  layout: RiverLayout
  /** A colour for each band between each pair of points: `colours[band][i]` ends at point i. */
  colours: Rgb[][]
  /** What the market did each month, in paise, for the small bars below. */
  tide: number[]
  w: number
  h: number
  /** The middle line of those bars, and how far they may reach. */
  tideAt: number
  tideReach: number
  /** Names stand at its right end. */
  names: boolean
  /** The race: bands are lines. */
  lines: boolean
}

export interface RiverMark {
  /** The point being read; null for none. */
  at: number | null
  key: string | null
}

interface Shape {
  xs: number[]
  low: number[][]
  high: number[][]
  rgb: Rgb[][]
}

const shapeOf = (s: RiverScene): Shape => ({ xs: s.layout.xs, low: s.layout.bands.map((b) => b.low), high: s.layout.bands.map((b) => b.high), rgb: s.colours })
const blend = (a: number[], b: number[], t: number): number[] => b.map((v, i) => (a[i] ?? v) + (v - (a[i] ?? v)) * t)

export class RiverPainter {
  private scene: RiverScene | null = null
  private from: Shape | null = null
  private now: Shape | null = null
  private started = 0
  private strength: number[] = []
  private mark: RiverMark = { at: null, key: null }
  private frame = 0
  private entered = false

  constructor(private canvas: HTMLCanvasElement, private paint: Paint) {}

  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  show(scene: RiverScene) {
    const same = this.scene && this.now && this.scene.layout.bands.length === scene.layout.bands.length && this.scene.layout.xs.length === scene.layout.xs.length
    const resized = !this.scene || this.scene.w !== scene.w || this.scene.h !== scene.h
    if (same && !resized && !calm()) {
      this.from = this.now
      this.started = performance.now()
    } else if (!this.entered && !calm()) {
      // The first time, the river rises from its bed.
      const flat = scene.layout.bands.map((b) => b.low.map(() => scene.layout.floor))
      this.from = { ...shapeOf(scene), low: flat, high: flat }
      this.started = performance.now()
    } else {
      this.from = null
      this.now = shapeOf(scene)
    }
    this.entered = true
    this.scene = scene
    if (this.strength.length !== scene.layout.bands.length) this.strength = scene.layout.bands.map(() => 1)
    this.wake()
  }

  point(mark: RiverMark) {
    if (mark.at === this.mark.at && mark.key === this.mark.key) return
    this.mark = mark
    this.wake()
  }

  private wake() {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick)
  }

  private tick = (time: number) => {
    this.frame = 0
    const s = this.scene
    if (!s) return
    let busy = false
    const goal = shapeOf(s)
    if (this.from) {
      const t = clamp((time - this.started) / 780, 0, 1)
      const e = settle(t)
      const f = this.from
      this.now = t >= 1 ? goal : { xs: blend(f.xs, goal.xs, e), low: goal.low.map((b, k) => blend(f.low[k], b, e)), high: goal.high.map((b, k) => blend(f.high[k], b, e)), rgb: goal.rgb.map((b, k) => b.map((c, i) => mixRgb(f.rgb[k]?.[i] ?? c, c, e))) }
      if (t >= 1) this.from = null
      else busy = true
    } else this.now = goal
    s.layout.bands.forEach((b, k) => {
      const want = this.mark.key && this.mark.key !== b.key ? 0.3 : 1
      const d = want - this.strength[k]
      if (Math.abs(d) < 0.01 || calm()) this.strength[k] = want
      else {
        this.strength[k] += d * 0.22
        busy = true
      }
    })
    this.draw(s, this.now)
    if (busy) this.wake()
  }

  private draw(s: RiverScene, shape: Shape) {
    const c = sharp(this.canvas, s.w, s.h)
    if (!c) return
    const { paint: p } = this
    const { xs } = shape
    const { bands, ticks, floor } = s.layout
    c.clearRect(0, 0, s.w, s.h)

    c.lineWidth = 1
    c.font = `500 12px ${getComputedStyle(this.canvas).fontFamily}`
    for (const t of ticks) {
      c.strokeStyle = css(p.ink, t.times === 1 ? 0.35 : 0.09)
      c.beginPath()
      c.moveTo(0, Math.round(t.y) + 0.5)
      c.lineTo(xs.at(-1)!, Math.round(t.y) + 0.5)
      c.stroke()
    }

    bands.forEach((b, k) => {
      const [low, high] = [shape.low[k], shape.high[k]]
      const [ml, mh] = [slopes(xs, low), slopes(xs, high)]
      c.globalAlpha = this.strength[k]
      const first = Math.max(b.from, 1)
      for (let i = first; i <= Math.min(b.to + 1, xs.length - 1); i++) {
        // The month it was bought in opens from nothing, and the one it was sold in closes.
        if (xs[i] < -2 || low[i] - high[i] + (low[i - 1] - high[i - 1]) < 0.15) continue
        const h = (xs[i] - xs[i - 1]) / 3
        // Down to a line's width it is drawn as a line, or it would thin out where it climbs.
        if (s.lines && low[i] - high[i] < 4 && low[i - 1] - high[i - 1] < 4) {
          const half = (low[i] - high[i]) / 2
          c.strokeStyle = css(shape.rgb[k][i])
          c.lineWidth = this.mark.key === b.key ? 3.5 : 2
          c.lineCap = 'butt'
          c.beginPath()
          c.moveTo(xs[i - 1], high[i - 1] + half)
          c.bezierCurveTo(xs[i - 1] + h, high[i - 1] + mh[i - 1] * h + half, xs[i] - h, high[i] - mh[i] * h + half, xs[i] + 0.3, high[i] + half)
          c.stroke()
          continue
        }
        const gap = Math.min(0.75, (low[i] - high[i]) / 5)
        c.fillStyle = css(shape.rgb[k][i])
        c.beginPath()
        c.moveTo(xs[i - 1], high[i - 1] + gap)
        c.bezierCurveTo(xs[i - 1] + h, high[i - 1] + mh[i - 1] * h + gap, xs[i] - h, high[i] - mh[i] * h + gap, xs[i] + 0.35, high[i] + gap)
        c.lineTo(xs[i] + 0.35, low[i] - gap)
        c.bezierCurveTo(xs[i] - h, low[i] - ml[i] * h - gap, xs[i - 1] + h, low[i - 1] + ml[i - 1] * h - gap, xs[i - 1], low[i - 1] - gap)
        c.closePath()
        c.fill()
      }
    })
    c.globalAlpha = 1
    c.lineWidth = 1

    // Each month's own move, up or down from a middle line.
    const most = Math.max(1, ...s.tide.map(Math.abs))
    s.tide.forEach((v, i) => {
      if (!i || !v || xs[i] <= 0) return
      const width = Math.min(18, (xs[i] - xs[i - 1]) * 0.62)
      const tall = Math.max(1.5, (Math.abs(v) / most) * s.tideReach)
      c.fillStyle = css(v < 0 ? p.down : p.up, this.mark.at === null || this.mark.at === i ? 1 : 0.32)
      c.beginPath()
      c.roundRect(xs[i] - (xs[i] - xs[i - 1]) / 2 - width / 2, v < 0 ? s.tideAt + 1 : s.tideAt - 1 - tall, width, tall, v < 0 ? [0, 0, 3, 3] : [3, 3, 0, 0])
      c.fill()
    })
    c.fillStyle = css(p.ink, 0.22)
    c.fillRect(0, s.tideAt - 0.5, xs.at(-1)!, 1)

    // A thin line from each band to its name, where the name had to move aside.
    const end = xs.at(-1)!
    if (s.names) for (const l of s.layout.labels) {
      c.strokeStyle = css(p.ink, this.mark.key === l.key ? 0.9 : 0.2)
      c.beginPath()
      c.moveTo(end + 3, l.at)
      c.bezierCurveTo(end + 12, l.at, end + 10, l.y, end + 20, l.y)
      c.stroke()
    }

    const at = this.mark.at
    if (at === null) return
    const x = xs[at]
    // What came after is still there, only quieter.
    c.fillStyle = css(p.page, this.mark.key ? 0.4 : 0.6)
    c.fillRect(x, 0, end - x + 1, floor + 1)
    c.fillStyle = css(p.ink)
    c.fillRect(Math.round(x) - 0.5, this.crest(shape, at) - 10, 1, s.tideAt + s.tideReach - this.crest(shape, at) + 10)
    const own = bands.findIndex((b) => b.key === this.mark.key)
    if (own >= 0 && shape.low[own][at] - shape.high[own][at] > 0.2) {
      c.strokeStyle = css(p.page)
      c.fillStyle = css(p.ink)
      c.lineWidth = 2
      c.beginPath()
      c.arc(x, (shape.low[own][at] + shape.high[own][at]) / 2, 5, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
  }

  private crest(shape: Shape, at: number): number {
    return Math.min(...shape.high.map((h) => h[at]))
  }

  /** The point and the band under a spot. */
  read(px: number, py: number): RiverMark {
    const s = this.scene
    if (!s || !this.now) return { at: null, key: null }
    const { xs } = this.now
    let at = 0
    xs.forEach((x, i) => {
      if (x >= -1 && Math.abs(x - px) < Math.abs(xs[at] - px)) at = i
    })
    if (py > s.layout.floor + 6) return { at, key: null }
    const j = clamp(xs.findIndex((x) => x > px), 1, xs.length - 1)
    const t = clamp((px - xs[j - 1]) / (xs[j] - xs[j - 1] || 1), 0, 1)
    let best: { key: string; far: number } | null = null
    s.layout.bands.forEach((b, k) => {
      if (at < b.from || at > b.to) return
      const [low, high] = [this.now!.low[k], this.now!.high[k]]
      const [l, h] = [low[j - 1] + (low[j] - low[j - 1]) * t, high[j - 1] + (high[j] - high[j - 1]) * t]
      if (l - h < 0.1) return
      const far = py > l ? py - l : py < h ? h - py : 0
      if (!best || far < best.far) best = { key: b.key, far }
    })
    const near = best as { key: string; far: number } | null
    return { at, key: near && near.far < 14 ? near.key : null }
  }
}
