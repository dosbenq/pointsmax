import { describe, expect, it } from 'vitest'
import { exampleMoney } from './example'
import { averagePaid, beats, behaviours, everyPurchase, findings, ifMarket, purchasesOf, together, tracksOf } from './insight'
import type { MoneyState } from './money-state'
import { buildPortfolio, type Position } from './portfolio'

const s = exampleMoney('2026-12-22')
const p = buildPortfolio(s)!
const tracks = tracksOf(p)
const b = behaviours(tracks, p.points.length)
const buys = everyPurchase(p, s.trades)
const named = (short: string) => tracks.find((t) => t.short === short)!

/** A holding with these units and prices at each month end, bought as the units say. */
function position(months: [asOf: string, units: number, price: number][], extra: Partial<Position> = {}): Position {
  const points = months.map(([asOf, units, price], i) => ({ asOf, units, price, value: Math.round(units * price), added: Math.round((units - (months[i - 1]?.[1] ?? 0)) * price) }))
  return { ...p.positions[0], key: 'X', name: 'X LIMITED', isins: ['INE000X01010'], points, splits: [], start: 0, value: points.at(-1)!.value, units: months.at(-1)![1], ...extra } as Position
}

describe('tracks', () => {
  it('lay every holding along the same months, and add up to the whole', () => {
    p.points.forEach((point, i) => expect(tracks.reduce((n, t) => n + t.values[i], 0)).toBe(point.total))
    expect(tracks.every((t) => t.values.length === p.points.length && t.rates[0] === null)).toBe(true)
  })

  it('have no move for the month a holding arrives', () => {
    const late = tracks.find((t) => t.from > 0)!
    expect(late.rates[late.from]).toBeNull()
    expect(late.rates[late.from + 1]).not.toBeNull()
  })
})

describe('together', () => {
  const up = [0.01, 0.02, -0.01, 0.03, -0.02, 0.01, 0.04, -0.03, 0.02]
  it('is 1 in step, -1 opposite, and unknown without enough months', () => {
    expect(together(up, up.map((x) => x * 2))).toBeCloseTo(1)
    expect(together(up, up.map((x) => -x))).toBeCloseTo(-1)
    expect(together(up.slice(0, 5), up.slice(0, 5))).toBeNull()
    expect(together(up, up.map(() => 0))).toBeNull()
  })
})

describe('behaviours', () => {
  it('measure against the visitor’s own index fund when there is one', () => {
    expect(b.marketName).toBe('Nifty 50 Index')
    expect(b.all.get(b.marketKey!)!.pull).toBe(1)
  })

  it('fall back on all equity together without one', () => {
    const rest = tracks.filter((t) => t.key !== b.marketKey)
    const other = behaviours(rest, p.points.length)
    expect(other.marketKey).toBeNull()
    expect(together(other.market, b.market)).toBeGreaterThan(0.8)
  })

  it('share the swings out so that they come to one', () => {
    const held = [...b.all.values()].filter((x) => x.track.value > 0)
    expect(held.reduce((n, x) => n + x.risk, 0)).toBeCloseTo(1)
    expect(b.all.get(named('Gold').key)!.risk).toBeLessThan(0)
  })

  it('put every holding in exactly one group', () => {
    const keys = b.groups.flatMap((g) => g.keys)
    expect(keys.toSorted()).toEqual(tracks.filter((t) => t.value > 0).map((t) => t.key).toSorted())
    expect(b.groups.length).toBeLessThan(keys.length)
  })

  it('move a holding by its own pull, and never below nothing', () => {
    const index = b.all.get(b.marketKey!)!
    expect(ifMarket(index, -0.3)).toBe(Math.round(index.track.value * 0.7))
    expect(ifMarket({ ...index, pull: 3 }, -0.5)).toBe(0)
  })
})

describe('purchases', () => {
  it('come from the trades where all are on file', () => {
    const motors = purchasesOf(named('Motors').position, s.trades)
    expect(motors[0]).toMatchObject({ on: '2020-07-07', exact: true })
    // One share has become five since, so the price paid is a fifth of the one on the contract.
    const trade = s.trades.find((t) => t.date === '2020-07-07' && named('Motors').position.isins.includes(t.isin))!
    expect(motors[0].price).toBeCloseTo(trade.amount / trade.units / 5)
  })

  it('come from the change in units otherwise, leaving out what was held at the start', () => {
    const x = position([['2026-01-31', 10, 100], ['2026-02-28', 10, 110], ['2026-03-31', 15, 120], ['2026-04-30', 15, 150]], { start: 1000 })
    const list = purchasesOf(x, [])
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ on: '2026-03-31', paid: 600, now: 750, exact: false })
  })

  it('beat a yearly rate or not, by how long they have had', () => {
    expect(beats({ on: '2024-12-01', times: 1.15 }, 0.07, '2026-12-01')).toBe(true)
    expect(beats({ on: '2024-12-01', times: 1.14 }, 0.07, '2026-12-01')).toBe(false)
    expect(beats({ on: '2026-12-01', times: 1 }, 0.4, '2026-12-01')).toBe(true)
  })
})

describe('the average paid', () => {
  it('moves with what is bought and not with what is sold', () => {
    const x = position([['2026-01-31', 10, 100], ['2026-02-28', 20, 200], ['2026-03-31', 5, 300]])
    const { line, exact } = averagePaid(x, [])
    expect(exact).toBe(false)
    expect(line.map((v) => Math.round(v!))).toEqual([100, 150, 150])
  })
})

describe('worth a look', () => {
  const found = findings(p, tracks, b, buys)
  it('is six things at most, each about a different holding', () => {
    expect(found.length).toBeGreaterThan(3)
    expect(found.length).toBeLessThanOrEqual(6)
    expect(new Set(found.map((f) => f.key)).size).toBe(found.length)
  })

  it('has nothing to say about one statement, and does not fall over', () => {
    const one: Pick<MoneyState, 'holdings'> = { holdings: s.holdings.slice(-1) }
    const only = buildPortfolio(one)!
    const t = tracksOf(only)
    const alone = behaviours(t, only.points.length)
    expect(findings(only, t, alone, everyPurchase(only, []))).toEqual([])
    expect([...alone.all.values()].every((x) => x.swing === null && Number.isFinite(x.risk))).toBe(true)
  })
})
