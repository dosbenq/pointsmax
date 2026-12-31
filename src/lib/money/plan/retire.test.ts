import { describe, expect, it } from 'vitest'
import { earliestStop, retirePlan, type RetireInput } from './retire'

const rs = (n: number) => n * 100
const lakh = (n: number) => rs(n * 100_000)
const flat: RetireInput = { age: 50, until: 60, start: lakh(12), monthly: 0, step: 0, before: 0, after: 0, cost: rs(10_000), other: 0, inflation: 0 }
const usual: RetireInput = { age: 30, until: 90, start: lakh(10), monthly: rs(30_000), step: 0.05, before: 0.1, after: 0.07, cost: rs(60_000), other: 0, inflation: 0.05 }

describe('stopping work', () => {
  it('pays each month out of what is there, and lasts exactly as long as it adds up', () => {
    const p = retirePlan(flat, 50)
    expect(p.runsOut).toBeNull()
    expect(p.left).toBe(0)
    expect(p.years[0].worth).toBe(rs(10_80_000))
    expect(retirePlan({ ...flat, start: rs(11_90_000) }, 50).runsOut).toBe(59)
    expect(retirePlan({ ...flat, start: 0 }, 50)).toMatchObject({ runsOut: 50, saved: 0 })
  })
  it('finds the first age that lasts, and one year sooner does not', () => {
    const stop = earliestStop(usual)!
    expect(stop).toBeGreaterThan(40)
    expect(retirePlan(usual, stop).runsOut).toBeNull()
    expect(retirePlan(usual, stop - 1).runsOut).not.toBeNull()
    expect(earliestStop({ ...usual, monthly: 0, start: 0 })).toBeNull()
  })
  it('moves the right way: more saved or less spent is sooner, slower growth is later', () => {
    const stop = earliestStop(usual)!
    expect(earliestStop({ ...usual, monthly: rs(45_000) })!).toBeLessThan(stop)
    expect(earliestStop({ ...usual, cost: rs(48_000) })!).toBeLessThan(stop)
    expect(earliestStop({ ...usual, other: rs(20_000) })!).toBeLessThanOrEqual(stop)
    expect(earliestStop({ ...usual, before: 0.08, after: 0.05 })!).toBeGreaterThan(stop)
  })
  it('counts other income only from 60', () => {
    const p = { ...flat, start: lakh(6), other: rs(10_000), until: 70 }
    expect(retirePlan(p, 50).runsOut).toBe(55)
    expect(retirePlan({ ...p, start: lakh(12) }, 50).runsOut).toBeNull()
  })
  it('takes the tax on gains out as well', () => {
    // Money that has doubled: half of each sale is gain, taxed above Rs 1.25 lakh a year.
    const p: RetireInput = { ...flat, age: 49, until: 51, start: lakh(50), before: 1, cost: lakh(1) }
    const y = retirePlan(p, 50)
    const sold = lakh(100) - y.left
    expect(Math.abs(sold - (sold / 2 - lakh(1.25)) * 0.13 - lakh(12))).toBeLessThan(rs(5))
  })
})
