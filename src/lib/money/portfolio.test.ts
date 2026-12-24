import { describe, expect, it } from 'vitest'
import { exampleMoney } from './example'
import { exampleIndex } from './example-holdings'
import { EMPTY_MONEY, addRead, sanitizeMoney } from './money-state'
import { assetOf, buildPortfolio, mixOverTime, sameMoneyIn, snapshots, statementsRead, yearlyRate } from './portfolio'
import type { Holding, HoldingsInfo } from './types'

const fund = (units: number, price: number, isin = 'INF000EX0001', name = 'Example Index Fund'): Holding => ({ isin, name, kind: 'fund', units, value: Math.round(units * price * 100) })
const share = (units: number, price: number, isin = 'INE00EX01010'): Holding => ({ isin, name: 'Example Motors', kind: 'share', units, value: Math.round(units * price * 100) })
const on = (asOf: string, items: Holding[], more: Partial<HoldingsInfo> = {}): HoldingsInfo => ({ source: 'nsdl', asOf, items, printed: null, ...more })
const state = (...holdings: HoldingsInfo[]) => ({ holdings })

describe('growth and what was added', () => {
  it('splits a change in value into price on old units and new units at the new price', () => {
    const p = buildPortfolio(state(on('2026-01-31', [fund(100, 10)]), on('2026-02-28', [fund(150, 12)])))!
    expect(p.points[1]).toMatchObject({ added: 600_00, grew: 200_00, total: 1800_00, put: 1600_00 })
    expect(p.points[1].rate).toBeCloseTo(0.2)
    expect([p.start, p.added, p.grew]).toEqual([1000_00, 600_00, 200_00])
  })

  it('counts a sale as money taken out, not a loss', () => {
    const p = buildPortfolio(state(on('2026-01-31', [fund(100, 10), share(10, 50)]), on('2026-02-28', [fund(100, 11)])))!
    expect(p.points[1]).toMatchObject({ added: -500_00, grew: 100_00 })
    expect(p.sold.map((x) => x.name)).toEqual(['Example Motors'])
  })

  it('does not take a split or a bonus for a purchase, even when the share gets a new code', () => {
    const same = buildPortfolio(state(on('2026-01-31', [share(10, 1000)]), on('2026-02-28', [share(50, 210)])))!
    expect(same.points[1]).toMatchObject({ added: 0, grew: 500_00 })
    const coded = buildPortfolio(state(on('2026-01-31', [share(10, 1000)]), on('2026-02-28', [share(50, 190, 'INE00EX01028')])))!
    expect(coded.points[1]).toMatchObject({ added: 0, grew: -500_00 })
    expect(coded.positions).toHaveLength(1)
    expect(coded.positions[0]).toMatchObject({ isin: 'INE00EX01028', since: '2026-01-31' })
    expect(coded.positions[0].points[0].price).toBe(200_00)
  })

  it('still sees a real purchase that doubles the units', () => {
    const p = buildPortfolio(state(on('2026-01-31', [share(10, 1000)]), on('2026-02-28', [share(20, 1010)])))!
    expect(p.points[1]).toMatchObject({ added: 10_100_00, grew: 100_00 })
  })

  it('names the months with no statement', () => {
    const p = buildPortfolio(state(on('2026-01-31', [fund(1, 10)]), on('2026-04-30', [fund(1, 10)])))!
    expect(p.points[1].missing).toEqual(['2026-02', '2026-03'])
  })
})

describe('returns', () => {
  it('allows for when money went in, and says nothing under a year', () => {
    expect(yearlyRate([{ on: '2025-01-01', amount: 100 }], { on: '2026-01-01', amount: 110 })).toBeCloseTo(0.1, 4)
    expect(yearlyRate([{ on: '2025-01-01', amount: 100 }, { on: '2025-07-02', amount: 100 }], { on: '2026-01-01', amount: 215 })).toBeCloseTo(0.1, 2)
    expect(buildPortfolio(state(on('2026-01-31', [fund(1, 10)]), on('2026-04-30', [fund(1, 12)])))!.rate).toBeNull()
  })

  it('finds the deepest fall, untouched by money added in it', () => {
    const p = buildPortfolio(state(on('2026-01-31', [fund(10, 100)]), on('2026-02-28', [fund(30, 80)]), on('2026-03-31', [fund(30, 70)]), on('2026-04-30', [fund(30, 101)])))!
    expect(p.fall).toMatchObject({ from: '2026-01-31', low: '2026-03-31', back: '2026-04-30' })
    expect(p.fall!.depth).toBeCloseTo(0.3)
  })

  it('puts the same money into one fund, and gives up when a price is missing', () => {
    const p = buildPortfolio(state(on('2026-01-31', [fund(10, 100)]), on('2026-02-28', [fund(20, 100)])))!
    expect(sameMoneyIn(p, (m) => (m === '2026-01' ? 10 : 20))).toMatchObject({ values: [1000_00, 3000_00] })
    expect(sameMoneyIn(p, (m) => (m === '2026-01' ? 10 : undefined))).toBeNull()
  })
})

describe('which statements count', () => {
  it('uses one depository, and the other only where the first has no statement', () => {
    const s = state(on('2026-01-31', [fund(1, 10)]), on('2026-02-28', [fund(1, 10)]), on('2026-02-28', [fund(9, 10)], { source: 'cdsl' }), on('2026-03-31', [fund(2, 10)], { source: 'cdsl' }), on('2026-03-31', [fund(9, 10)], { source: 'cams' }))
    expect(snapshots(s).map((x) => [x.month, x.source])).toEqual([['2026-01', 'nsdl'], ['2026-02', 'nsdl'], ['2026-03', 'cdsl']])
  })

  it('says what is unread, kept only as a total, or off the printed total', () => {
    const s = { ...addRead(EMPTY_MONEY, [{ kind: 'holdings', holdings: on('2026-02-28', [fund(1, 10)], { printed: 10_00 }) }, { kind: 'holdings', holdings: on('2026-03-31', [fund(1, 10)], { printed: 50_00 }) }]), depository: ['a', 'b'], seen: ['a'] }
    s.worth.unshift({ source: 'nsdl', asOf: '2026-01-31', total: 5_00 })
    expect(statementsRead(s)).toMatchObject({ read: 2, unread: 1, totalsOnly: 1, checked: 2, matched: 1 })
  })

  it('asks for depository statements again when a save is from before every month was kept', () => {
    const kept = addRead(EMPTY_MONEY, [{ kind: 'holdings', holdings: on('2026-02-28', [fund(1, 10)]) }])
    expect(sanitizeMoney({ ...kept, v: 1 }).reread).toBe(true)
    expect(sanitizeMoney(kept).reread).toBe(false)
  })
})

describe('kinds of holding', () => {
  it.each([
    ['fund', 'Example Liquid Fund', 'cash'],
    ['fund', 'Example Corporate Bond Fund', 'debt'],
    ['fund', 'Example Gold ETF', 'gold'],
    ['fund', 'Example Aggressive Hybrid Fund', 'mixed'],
    ['fund', 'Example Midcap Fund', 'equity'],
    ['share', 'Example Goldsmiths', 'shares'],
    ['share', 'Example Office REIT', 'other'],
    ['bond', 'Example Finance 9% 2028', 'debt'],
    ['gold', 'Sovereign Gold Bond 2029', 'gold'],
  ] as const)('%s "%s" is %s', (kind, name, asset) => expect(assetOf({ kind, name })).toBe(asset))
})

describe('the example portfolio', () => {
  const s = exampleMoney('2026-12-22')
  const p = buildPortfolio(s)!

  it('adds up in every month, year, kind and holding', () => {
    for (const [i, x] of p.points.entries()) if (i) expect(p.points[i - 1].total + x.added + x.grew).toBe(x.total)
    expect(p.start + p.added + p.grew).toBe(p.total)
    expect(p.years.reduce((n, y) => n + y.grew, 0)).toBe(p.grew)
    expect(p.mix.reduce((n, a) => n + a.value, 0)).toBe(p.total)
    expect([...p.positions, ...p.sold].reduce((n, x) => n + x.gain, 0)).toBe(p.grew)
  })

  it('narrows to a year and to one kind', () => {
    expect(buildPortfolio(s, { from: '2025-11' })!.points).toHaveLength(13)
    const shares = buildPortfolio(s, { asset: 'shares' })!
    expect(shares.total).toBe(p.mix.find((m) => m.id === 'shares')!.value)
    expect(shares.positions.every((x) => x.asset === 'shares')).toBe(true)
    expect(mixOverTime(s)).toHaveLength(p.points.length)
  })

  it('has a split, a sale, a gap and an index to be set against', () => {
    expect(p.points.some((x) => x.moves.some((m) => m.split))).toBe(true)
    expect(p.sold).toHaveLength(1)
    expect(p.points.filter((x) => x.missing.length)).toHaveLength(1)
    const index = exampleIndex('2026-12-22')
    expect(sameMoneyIn(p, (m) => index[m])!.rate).toBeGreaterThan(0)
  })
})
