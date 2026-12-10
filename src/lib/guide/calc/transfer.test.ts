import { describe, expect, it } from 'vitest'
import { fixture as ix } from './fixture'
import { addToLedger, allocate, allowancesForCard, changeDates, roomLeft, stepOf, termsAt, transfer } from './transfer'

describe('transfer()', () => {
  it('converts within the cap and reports what is left', () => {
    const r = transfer(ix, 'atlas', 'aeroplan', 20_000)
    expect(r).toMatchObject({ status: 'ok', tier: 'confirmed', pointsUsed: 20_000, miles: 40_000, limits: [], transactions: 1 })
    expect(r.allowances).toHaveLength(1)
    expect(r.allowances[0]).toMatchObject({ usedBefore: 0, uses: 20_000, remaining: 10_000 })
    expect(r.allowances[0].allowance).toMatchObject({ id: 'card:atlas:year:A', amount: 30_000, period: 'year', shared: true })
  })

  it('cuts a transfer down to the yearly allowance (never 1,00,000 Atlas miles into 2,00,000)', () => {
    const r = transfer(ix, 'atlas', 'aeroplan', 100_000)
    expect(r.pointsUsed).toBe(30_000)
    expect(r.miles).toBe(60_000)
    expect(r.limits).toEqual([{ kind: 'allowance', allowanceId: 'card:atlas:year:A', allowed: 30_000 }])
    expect(r.allowances[0].remaining).toBe(0)
  })

  it('moves nothing below the minimum', () => {
    const r = transfer(ix, 'atlas', 'aeroplan', 499)
    expect(r.miles).toBe(0)
    expect(r.pointsUsed).toBe(0)
    expect(r.transactions).toBe(0)
    expect(r.limits.at(-1)).toEqual({ kind: 'minimum', points: 500, programmeUnits: null })
    expect(transfer(ix, 'atlas', 'aeroplan', 500).miles).toBe(1000)
  })

  it('moves whole steps of the ratio and of the bank multiple', () => {
    expect(stepOf([5, 4], null)).toBe(5)
    expect(stepOf([2, 1], { points: 2000, multipleOf: 2000, programmeUnits: null, uncertain: false })).toBe(2000)
    expect(stepOf([2, 1], { points: 900, multipleOf: 900, programmeUnits: null, uncertain: false })).toBe(900)
    expect(stepOf([5, 4], { points: 2000, multipleOf: 2000, programmeUnits: null, uncertain: false })).toBe(2000)
    expect(stepOf([3, 1], { points: 1000, multipleOf: 1000, programmeUnits: null, uncertain: false })).toBe(3000)
    const m = transfer(ix, 'magnus', 'accor', 1003)
    expect(m).toMatchObject({ pointsUsed: 1000, miles: 800 })
    expect(m.limits).toEqual([{ kind: 'step', step: 5, dropped: 3 }])
    const s = transfer(ix, 'elite', 'avios', 7_999)
    expect(s).toMatchObject({ pointsUsed: 6_000, miles: 3_000 })
    expect(transfer(ix, 'elite', 'avios', 1_999).miles).toBe(0)
  })

  it("respects a programme's own minimum in its units", () => {
    // 1,000 EDGE Miles become 2,000 miles: under Miles & More's 3,000.
    const r = transfer(ix, 'atlas', 'mm', 1_000)
    expect(r.miles).toBe(0)
    expect(r.limits.at(-1)).toMatchObject({ kind: 'minimum', programmeUnits: 3000 })
    expect(transfer(ix, 'atlas', 'mm', 1_500).miles).toBe(3_000)
  })

  it('applies every cap at once: group allowance and programme limit', () => {
    const r = transfer(ix, 'atlas', 'mm', 150_000)
    // Group B allows 1,20,000 points, but Miles & More takes at most 2,00,000 miles = 1,00,000 points.
    expect(r).toMatchObject({ pointsUsed: 100_000, miles: 200_000 })
    expect(r.limits.map((l) => l.kind === 'allowance' && l.allowanceId)).toEqual(['card:atlas:year:B', 'programme:axis:mm:year'])
    const units = r.allowances.find((a) => a.allowance.counts === 'programme_units')
    expect(units).toMatchObject({ uses: 200_000, remaining: 0 })
  })

  it('treats per-transaction caps as a number of transfers, not a limit', () => {
    const r = transfer(ix, 'plat', 'marriott', 2_000_000)
    expect(r).toMatchObject({ pointsUsed: 2_000_000, miles: 2_000_000, transactions: 3, allowances: [] })
  })

  it('reads "per transaction or calendar year" as a yearly limit', () => {
    const r = transfer(ix, 'plat', 'avios', 2_000_000)
    expect(r.pointsUsed).toBe(900_000)
    expect(r.allowances[0].allowance).toMatchObject({ period: 'year', readAsYear: true })
  })

  it('never computes an unconfirmed route, and says when there is no route', () => {
    expect(transfer(ix, 'infinia', 'marriott', 50_000)).toMatchObject({ status: 'unconfirmed', miles: 0, ratio: null, tier: 'unconfirmed' })
    expect(transfer(ix, 'elite', 'marriott', 50_000)).toMatchObject({ status: 'no-route', route: null, tier: null })
  })

  it('keeps reported routes computed and flagged', () => {
    expect(transfer(ix, 'infinia', 'aeroplan', 10_000)).toMatchObject({ status: 'ok', tier: 'reported', miles: 10_000 })
  })

  it('switches to an announced change from its date', () => {
    expect(transfer(ix, 'atlas', 'aeroplan', 10_000, '2026-12-31').miles).toBe(20_000)
    const after = transfer(ix, 'atlas', 'aeroplan', 100_000, '2027-01-01')
    expect(after).toMatchObject({ changed: true, ratio: [2, 1], pointsUsed: 20_000, miles: 10_000 })
    expect(after.allowances[0].allowance.amount).toBe(20_000)
  })

  it('gives no number after a notice that does not clearly name the partner', () => {
    expect(transfer(ix, 'atlas', 'krisflyer', 10_000, '2027-01-01')).toMatchObject({ status: 'unclear', miles: 0, changed: true })
    expect(transfer(ix, 'atlas', 'krisflyer', 10_000).miles).toBe(20_000)
  })

  it('cleans odd inputs', () => {
    expect(transfer(ix, 'atlas', 'aeroplan', -5).miles).toBe(0)
    expect(transfer(ix, 'atlas', 'aeroplan', Number.NaN).asked).toBe(0)
    expect(transfer(ix, 'atlas', 'aeroplan', 1000.9)).toMatchObject({ asked: 1000, miles: 2000 })
  })
})

describe('allocation across a shared allowance', () => {
  it('lets one partner drain what the others can get', () => {
    const { results, ledger } = allocate(ix, 'atlas', [{ programme: 'aeroplan', points: 25_000 }, { programme: 'krisflyer', points: 25_000 }])
    expect(results[0]).toMatchObject({ pointsUsed: 25_000, miles: 50_000 })
    expect(results[1]).toMatchObject({ pointsUsed: 5_000, miles: 10_000 })
    expect(results[1].allowances[0]).toMatchObject({ usedBefore: 25_000, uses: 5_000, remaining: 0 })
    expect(ledger['card:atlas:year:A']).toBe(30_000)
    // Group B is a separate allowance.
    expect(transfer(ix, 'atlas', 'mm', 10_000, 'today', { ledger }).pointsUsed).toBe(10_000)
  })

  it('drops a send that the remainder cannot carry past the minimum', () => {
    const { results } = allocate(ix, 'atlas', [{ programme: 'aeroplan', points: 29_700 }, { programme: 'krisflyer', points: 5_000 }])
    expect(results[1].miles).toBe(0)
    expect(results[1].limits.map((l) => l.kind)).toEqual(['allowance', 'minimum'])
  })

  it('shares a programme limit across cards of the same bank', () => {
    const first = transfer(ix, 'atlas', 'mm', 100_000)
    const ledger = addToLedger({}, first.allowances)
    const second = transfer(ix, 'magnus', 'mm', 100_000, 'today', { ledger })
    expect(second.miles).toBe(0)
    expect(roomLeft(ix, 'magnus', 'mm', 'today', ledger)).toBe(0)
  })

  it('lists a card’s allowances and who shares each', () => {
    const list = allowancesForCard(ix, 'atlas')
    expect(list.map((a) => [a.allowance.id, a.programmes])).toEqual([
      ['card:atlas:year:A', ['aeroplan', 'krisflyer']],
      ['card:atlas:year:B', ['mm']],
      ['programme:axis:mm:year', ['mm']],
    ])
    const after = allowancesForCard(ix, 'atlas', '2027-01-01', { 'card:atlas:year:A': 5_000 })
    expect(after[0]).toMatchObject({ programmes: ['aeroplan'], used: 5_000, remaining: 15_000 })
  })

  it('reports room left (Infinity with no cap)', () => {
    expect(roomLeft(ix, 'atlas', 'aeroplan')).toBe(30_000)
    expect(roomLeft(ix, 'elite', 'avios')).toBe(Number.POSITIVE_INFINITY)
    expect(roomLeft(ix, 'infinia', 'marriott')).toBe(0)
  })
})

describe('dates', () => {
  it('lists the change dates a reader can switch to', () => {
    expect(changeDates(ix, ['atlas', 'infinia'])).toEqual(['2027-01-01'])
    expect(changeDates(ix, ['elite'])).toEqual([])
  })

  it('reads terms on a date', () => {
    const route = ix.route('atlas', 'aeroplan')
    if (!route) throw new Error('fixture')
    expect(termsAt(ix, route, 'today')).toMatchObject({ status: 'ok', changed: false, ratio: [1, 2] })
    expect(termsAt(ix, route, '2027-06-01')).toMatchObject({ status: 'ok', changed: true, ratio: [2, 1] })
  })
})
