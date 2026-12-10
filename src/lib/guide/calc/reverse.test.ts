import { describe, expect, it } from 'vitest'
import { fixture as ix } from './fixture'
import { pointsNeeded, reachTarget } from './reverse'
import { transfer } from './transfer'

describe('pointsNeeded()', () => {
  it('finds the points for a target that fits in one period', () => {
    const n = pointsNeeded(ix, 'atlas', 'aeroplan', 40_000)
    expect(n).toMatchObject({ status: 'ok', pointsNeeded: 20_000, milesArriving: 40_000, periods: 1, fitsInOnePeriod: true, binding: null })
    // The forward calculation agrees.
    expect(transfer(ix, 'atlas', 'aeroplan', n.pointsNeeded).miles).toBe(40_000)
  })

  it('rounds up to whole steps and to the minimum', () => {
    expect(pointsNeeded(ix, 'magnus', 'accor', 801)).toMatchObject({ pointsNeeded: 1005, milesArriving: 804 })
    expect(pointsNeeded(ix, 'elite', 'avios', 100)).toMatchObject({ pointsNeeded: 2000, milesArriving: 1000 })
    expect(pointsNeeded(ix, 'elite', 'avios', 1001)).toMatchObject({ pointsNeeded: 4000, milesArriving: 2000 })
    expect(pointsNeeded(ix, 'atlas', 'mm', 10)).toMatchObject({ pointsNeeded: 1500, milesArriving: 3000 })
    expect(pointsNeeded(ix, 'atlas', 'aeroplan', 0)).toMatchObject({ pointsNeeded: 0, periods: 1 })
  })

  it('spreads a target past the cap over several periods', () => {
    const n = pointsNeeded(ix, 'atlas', 'aeroplan', 150_000)
    expect(n).toMatchObject({ pointsNeeded: 75_000, periods: 3, fitsInOnePeriod: false, period: 'year', roomNow: 30_000, roomPerPeriod: 30_000 })
    expect(n.binding?.id).toBe('card:atlas:year:A')
  })

  it('counts what this period already used', () => {
    const n = pointsNeeded(ix, 'atlas', 'aeroplan', 40_000, 'today', { 'card:atlas:year:A': 25_000 })
    expect(n).toMatchObject({ roomNow: 5_000, periods: 2 })
    // Room below the minimum moves nothing this period.
    const m = pointsNeeded(ix, 'atlas', 'aeroplan', 40_000, 'today', { 'card:atlas:year:A': 29_800 })
    expect(m).toMatchObject({ roomNow: 200, periods: 2 })
    const k = pointsNeeded(ix, 'atlas', 'aeroplan', 70_000, 'today', { 'card:atlas:year:A': 29_800 })
    expect(k.periods).toBe(3)
  })

  it('uses monthly periods for a monthly cap', () => {
    expect(pointsNeeded(ix, 'infinia', 'krisflyer', 400_000)).toMatchObject({ pointsNeeded: 400_000, periods: 3, period: 'month' })
  })

  it('takes the tightest of several caps', () => {
    const n = pointsNeeded(ix, 'atlas', 'mm', 500_000)
    expect(n).toMatchObject({ roomPerPeriod: 100_000, periods: 3 })
    expect(n.binding?.id).toBe('programme:axis:mm:year')
  })

  it('applies an announced change', () => {
    expect(pointsNeeded(ix, 'atlas', 'aeroplan', 40_000, '2027-01-01')).toMatchObject({ pointsNeeded: 80_000, periods: 4, changed: true })
    expect(pointsNeeded(ix, 'atlas', 'krisflyer', 40_000, '2027-01-01')).toMatchObject({ status: 'unclear', pointsNeeded: 0 })
  })

  it('never computes unconfirmed routes', () => {
    expect(pointsNeeded(ix, 'infinia', 'marriott', 10_000)).toMatchObject({ status: 'unconfirmed', pointsNeeded: 0, reachable: false })
    expect(pointsNeeded(ix, 'elite', 'marriott', 10_000).status).toBe('no-route')
  })
})

describe('reachTarget()', () => {
  it('ranks by points, confirmed before reported at the same number', () => {
    const list = reachTarget(ix, 'krisflyer', 20_000)
    expect(list.map((n) => [n.card, n.pointsNeeded, n.tier, n.best])).toEqual([
      ['atlas', 10_000, 'confirmed', true],
      ['infinia', 20_000, 'confirmed', false],
      ['elite', 40_000, 'confirmed', false],
    ])
    const aero = reachTarget(ix, 'aeroplan', 10_000)
    expect(aero[0]).toMatchObject({ card: 'atlas', best: true })
    expect(aero[1]).toMatchObject({ card: 'infinia', tier: 'reported', best: false })
  })

  it('puts a reported route below a confirmed one at the same rate', () => {
    const list = reachTarget(ix, 'marriott', 1_000)
    expect(list.map((n) => [n.card, n.status])).toEqual([['plat', 'ok'], ['infinia', 'unconfirmed']])
    expect(list[0].best).toBe(true)
  })

  it('moves unclear routes after the computed ones and can be limited to a wallet', () => {
    const later = reachTarget(ix, 'krisflyer', 20_000, '2027-01-01')
    expect(later.at(-1)).toMatchObject({ card: 'atlas', status: 'unclear', best: false })
    expect(reachTarget(ix, 'krisflyer', 20_000, 'today', { cards: ['elite'] }).map((n) => n.card)).toEqual(['elite'])
  })
})
