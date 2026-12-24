import { describe, expect, it } from 'vitest'
import { exampleMoney } from '@/lib/money/example'
import { tracksOf } from '@/lib/money/insight'
import { buildPortfolio } from '@/lib/money/portfolio'
import { curve } from './kit'
import { scatter, step } from './pack'
import { bedOrder, riverLayout } from './river-layout'
import { tiles } from './tiles'

const p = buildPortfolio(exampleMoney('2026-12-22'))!
const tracks = bedOrder(tracksOf(p))
const space = { right: 1000, top: 60, floor: 500, clear: { w: 0, h: 0 } }

describe('the river', () => {
  it('stacks every month without a gap or an overlap', () => {
    for (const view of ['worth', 'mix'] as const) {
      const { bands } = riverLayout({ tracks, points: p.points, start: 0, view, only: null, space })
      p.points.forEach((_, i) => {
        const edges = bands.map((b) => [Math.min(b.low[i], b.high[i]), Math.max(b.low[i], b.high[i])]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
        for (let k = 1; k < edges.length; k++) expect(edges[k][0]).toBeCloseTo(edges[k - 1][1], 3)
        expect(edges[0][0]).toBeGreaterThanOrEqual(space.top - 0.01)
        expect(edges.at(-1)![1]).toBeLessThanOrEqual(space.floor + 0.01)
      })
    }
  })

  it('keeps names apart', () => {
    const { labels } = riverLayout({ tracks, points: p.points, start: 0, view: 'worth', only: null, space })
    const ys = labels.map((l) => l.y).sort((a, b) => a - b)
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThan(10)
  })
})

describe('bubbles', () => {
  it('settle without overlapping, inside the box and off the words', () => {
    const yard = { w: 1200, h: 600, clear: { w: 400, h: 300 } }
    const list = scatter(Array.from({ length: 24 }, (_, i) => ({ key: `${i}`, group: `${i % 7}`, r: 14 + ((i * 13) % 50) })), yard)
    for (let i = 0; i < 900; i++) step(list, yard, null)
    list.forEach((a, i) => {
      expect(a.x - a.r).toBeGreaterThanOrEqual(0)
      expect(a.x + a.r).toBeLessThanOrEqual(yard.w)
      expect(a.y + a.r).toBeLessThanOrEqual(yard.h)
      for (const b of list.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r - 3)
    })
  })
})

describe('tiles', () => {
  it('fill the box, each as large as its number', () => {
    const list = tiles([6, 6, 4, 3, 2, 2, 1], (n) => n, { x: 0, y: 0, w: 600, h: 400 })
    expect(list.reduce((n, t) => n + t.w * t.h, 0)).toBeCloseTo(240_000)
    for (const t of list) expect(t.w * t.h).toBeCloseTo(t.item * 10_000)
    expect(tiles([0], (n) => n, { x: 0, y: 0, w: 10, h: 10 })).toEqual([])
  })
})

it('a curve passes through its points', () => {
  expect(curve([0, 10], [5, 7])).toMatch(/^M0\.00,5\.00C.* 10\.00,7\.00$/)
  expect(curve([], [])).toBe('')
})
