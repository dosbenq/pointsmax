import { describe, expect, it } from 'vitest'
import { formatNumber, transfer } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { cardFacts, cardsFromSearch, compareCards, decide, searchFor, startingPairs, type Cell } from './model'

const cell = (card: string, miles: number | null, tier: 'confirmed' | 'reported' | 'unconfirmed' | null, ratio: [number, number] | null, status: Cell['status'] = 'ok'): Cell => ({
  card, status, tier, ratio, limit: null, miles,
})

describe('decide()', () => {
  it('calls a card better only where the cards differ', () => {
    expect(decide([cell('a', 60_000, 'confirmed', [1, 2]), cell('b', 50_000, 'confirmed', [2, 1])], true)).toMatchObject({ better: 'a' })
    expect(decide([cell('a', 50_000, 'confirmed', [2, 1]), cell('b', 50_000, 'confirmed', [2, 1])], true)).toMatchObject({ better: null, held: false })
  })

  it('compares rates without points, and miles with them', () => {
    // a has the better rate, b more miles (a's limit holds it back).
    const cells = [cell('a', 30_000, 'confirmed', [1, 2]), cell('b', 50_000, 'confirmed', [2, 1])]
    expect(decide(cells, false).better).toBe('a')
    expect(decide(cells, true).better).toBe('b')
  })

  it('lets a confirmed rate beat a reported one at the same figure', () => {
    expect(decide([cell('a', 50_000, 'reported', [1, 1]), cell('b', 50_000, 'confirmed', [1, 1])], true)).toMatchObject({ better: 'b' })
  })

  it('never calls a reported route better than a confirmed one at the same rate', () => {
    expect(decide([cell('a', 15_000, 'confirmed', [2, 1]), cell('b', 50_000, 'reported', [2, 1])], true)).toEqual({ better: null, only: null, held: true })
    // At a strictly better rate a reported route may win.
    expect(decide([cell('a', 50_000, 'confirmed', [2, 1]), cell('b', 1_00_000, 'reported', [1, 1])], true)).toMatchObject({ better: 'b' })
  })

  it('calls a single card with a rate the only route, and ignores unconfirmed ones', () => {
    expect(decide([cell('a', 50_000, 'confirmed', [2, 1]), cell('b', null, 'unconfirmed', null, 'unconfirmed')], true)).toEqual({ better: null, only: 'a', held: false })
    expect(decide([cell('a', null, null, null, 'no-route'), cell('b', null, 'unconfirmed', null, 'unconfirmed')], false)).toEqual({ better: null, only: null, held: false })
  })
})

describe('compareCards()', () => {
  const c = compareCards(data, ['axis-atlas', 'hdfc-infinia'])

  it('builds the summary from the same rows as the table', () => {
    const [a, b] = c.sides
    expect(c.summary[0]).toBe(`Axis Atlas reaches ${formatNumber(a.reached.length)} and HDFC Infinia ${formatNumber(b.reached.length)} programmes; ${formatNumber(c.shared.length)} are reached by both.`)
    expect(c.rows.filter((r) => r.better === 'axis-atlas').length).toBe(a.better)
    for (const s of c.sides) for (const p of s.only) expect(c.rows.find((r) => r.programme.slug === p)?.only).toBe(s.card)
    expect(c.summary.at(-1)).toMatch(new RegExp(`^Together they reach ${formatNumber(c.union.length)} programmes`))
  })

  it('counts what holding both adds', () => {
    const widest = Math.max(...c.sides.map((s) => s.reached.length))
    const onlyCount = c.sides.reduce((n, s) => n + s.only.length, 0)
    expect(c.union.length).toBe(c.shared.length + onlyCount)
    expect(c.union.length - widest).toBe(Math.min(...c.sides.map((s) => s.only.length)))
  })

  it('never shows a number for an unconfirmed route', () => {
    for (const r of c.rows) for (const x of r.cells) if (x.status !== 'ok') expect([x.miles, x.ratio, x.limit]).toEqual([null, null, null])
  })

  it('fills the miles from each card’s own points, within the limits', () => {
    const withPoints = compareCards(data, ['axis-atlas', 'hdfc-infinia'], { 'axis-atlas': 1_00_000, 'hdfc-infinia': 1_50_000 })
    expect(withPoints.byMiles).toBe(true)
    const aeroplan = withPoints.rows.find((r) => r.programme.slug === 'air-canada-aeroplan')!
    expect(aeroplan.cells[0].miles).toBe(transfer(data, 'axis-atlas', 'air-canada-aeroplan', 1_00_000).miles)
    expect(aeroplan.cells[0].miles).toBe(60_000)
    // Points on one card only: rates decide, and only that card shows miles.
    const one = compareCards(data, ['axis-atlas', 'hdfc-infinia'], { 'axis-atlas': 1_00_000 })
    expect(one.byMiles).toBe(false)
    expect(one.rows.every((r) => r.cells[1].miles === null)).toBe(true)
  })

  it('handles three cards and drops unknown or repeated ones', () => {
    const three = compareCards(data, ['axis-atlas', 'hdfc-infinia', 'axis-atlas', 'nope', 'sbi-card-miles-elite', 'kotak-air'])
    expect(three.cards).toEqual(['axis-atlas', 'hdfc-infinia', 'sbi-card-miles-elite'])
    expect(three.summary[0]).toMatch(/reached by all three\.$/)
    expect(three.summary.join(' ')).not.toMatch(/undefined|NaN/)
  })

  it('has nothing to say about one card', () => {
    expect(compareCards(data, ['axis-atlas']).summary).toEqual([])
  })
})

describe('the URL', () => {
  it('reads ?cards= leniently and writes it back', () => {
    expect(cardsFromSearch(data, '?cards=axis-atlas,hdfc-infinia')).toEqual(['axis-atlas', 'hdfc-infinia'])
    expect(cardsFromSearch(data, '?cards=axis-atlas,nope,axis-atlas,hdfc-infinia,sbi-card-miles-elite,kotak-air')).toEqual(['axis-atlas', 'hdfc-infinia', 'sbi-card-miles-elite'])
    expect(cardsFromSearch(data, '')).toEqual([])
    expect(searchFor(['axis-atlas', 'hdfc-infinia'])).toBe('?cards=axis-atlas,hdfc-infinia')
    expect(searchFor([])).toBe('')
  })
})

describe('card facts', () => {
  it('lists the bank, the points, the reach and its groups', () => {
    const c = compareCards(data, ['axis-atlas', 'hdfc-infinia'])
    const facts = cardFacts(data, 'axis-atlas', c.sides[0])
    expect(facts.map((f) => f.term)).toEqual(['Bank', 'Earns', 'Reaches', 'Of which', 'Usual limit', 'Status'])
    expect(c.sides[0].usualLimit).toMatch(/Group A/)
    expect(facts[3].detail).toMatch(/^Star Alliance \d+/)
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
