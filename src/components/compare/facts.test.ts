import { describe, expect, it } from 'vitest'
import { formatNumber } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { compareCards, decide, startingPairs, type Cell } from './facts'

const none = { kind: 'none', miles: null, period: null, allowance: null } as const
const cell = (side: 'a' | 'b' | 'c', miles: number, tier: 'confirmed' | 'reported' | 'unconfirmed', ratio: [number, number] | null, status: Cell['status'] = 'ok'): Cell => ({
  side, card: side, status, tier, ratio, miles, pointsUsed: miles, capped: false, room: none,
})

describe('decide()', () => {
  it('marks a win only where the sides differ', () => {
    expect(decide([cell('a', 60_000, 'confirmed', [1, 2]), cell('b', 50_000, 'confirmed', [2, 1])])).toMatchObject({ winner: 'a' })
    expect(decide([cell('a', 50_000, 'confirmed', [2, 1]), cell('b', 50_000, 'confirmed', [2, 1])])).toMatchObject({ winner: null, held: false })
  })

  it('lets a confirmed rate beat a reported one at the same figure', () => {
    expect(decide([cell('a', 50_000, 'reported', [1, 1]), cell('b', 50_000, 'confirmed', [1, 1])])).toMatchObject({ winner: 'b' })
  })

  it('never gives a reported route the win over a confirmed one at the same rate', () => {
    expect(decide([cell('a', 15_000, 'confirmed', [2, 1]), cell('b', 50_000, 'reported', [2, 1])])).toEqual({ winner: null, only: null, held: true })
    // At a strictly better rate a reported route may win.
    expect(decide([cell('a', 50_000, 'confirmed', [2, 1]), cell('b', 1_00_000, 'reported', [1, 1])])).toMatchObject({ winner: 'b' })
  })

  it('calls a single numbered side the only route, and ignores unconfirmed ones', () => {
    expect(decide([cell('a', 50_000, 'confirmed', [2, 1]), cell('b', 0, 'unconfirmed', null, 'unconfirmed')])).toEqual({ winner: null, only: 'a', held: false })
    expect(decide([cell('a', 0, null as never, null, 'no-route'), cell('b', 0, 'unconfirmed', null, 'unconfirmed')])).toEqual({ winner: null, only: null, held: false })
  })
})

describe('compareCards()', () => {
  const c = compareCards(data, ['axis-atlas', 'hdfc-infinia'], 1_00_000)

  it('builds the summary from the same rows as the table', () => {
    const [a, b] = c.sides
    expect(c.summary[0]).toContain(`reaches ${formatNumber(a.reached.length)}`)
    expect(c.summary[0]).toContain(`reaches ${formatNumber(b.reached.length)}`)
    expect(c.summary[0]).toContain(formatNumber(c.shared.length))
    const wins = c.summary.find((s) => s.startsWith('With'))!
    for (const s of c.sides.filter((x) => x.wins)) expect(wins).toContain(`lands more in ${formatNumber(s.wins)}`)
    expect(c.rows.filter((r) => r.winner === 'a').length).toBe(a.wins)
    for (const s of c.sides) for (const p of s.only) expect(c.rows.find((r) => r.programme.slug === p)?.only).toBe(s.side)
  })

  it('counts every Venn region once', () => {
    const total = Object.values(c.regions).reduce((n, v) => n + v.length, 0)
    expect(total).toBe(c.union.length)
    expect(c.regions.ab?.length ?? 0).toBe(c.shared.length)
  })

  it('never shows a number for an unconfirmed route', () => {
    for (const r of c.rows) for (const x of r.cells) if (x.status !== 'ok') expect([x.miles, x.ratio]).toEqual([0, null])
  })

  it('handles three cards and drops unknown or repeated ones', () => {
    const three = compareCards(data, ['axis-atlas', 'hdfc-infinia', 'axis-atlas', 'nope', 'sbi-card-miles-elite', 'kotak-air'], 50_000)
    expect(three.cards).toEqual(['axis-atlas', 'hdfc-infinia', 'sbi-card-miles-elite'])
    expect(three.summary.join(' ')).not.toMatch(/undefined|NaN/)
  })
})

describe('startingPairs()', () => {
  it('offers pairs of open, featured cards, never repeating a card', () => {
    const pairs = startingPairs(data)
    expect(pairs.length).toBeGreaterThan(1)
    const seen = pairs.flatMap((p) => p.cards)
    expect(new Set(seen).size).toBe(seen.length)
    for (const s of seen) expect(data.card(s)?.availability).not.toBe('closed')
  })
})

describe('reach after an announced change', () => {
  it('keeps partners the notice leaves unstated in the reach count, and says so', () => {
    const today = compareCards(data, ['axis-atlas', 'hdfc-infinia'], 1_00_000)
    const after = compareCards(data, ['axis-atlas', 'hdfc-infinia'], 1_00_000, '2027-01-01')
    const atlas = (c: typeof today) => c.sides.find((s) => s.card === 'axis-atlas')!
    expect(atlas(after).reached.length).toBe(atlas(today).reached.length)
    expect(atlas(after).unstated.length).toBeGreaterThan(0)
    expect(after.together.reached).toBe(today.together.reached)
    expect(after.summary[0]).toContain('with rates not yet stated')
    for (const r of after.rows) {
      const cell = r.cells.find((c) => c.card === 'axis-atlas')
      if (cell?.status === 'unclear') expect(r.only).not.toBe('b')
    }
  })
})
