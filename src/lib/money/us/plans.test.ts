import { describe, expect, it } from 'vitest'
import { brokeragePlan, hsaPlan, iraPlan, k401Plan, savingsPlan, socialSecurity, usSideBySide } from './plans'
import { gainsTaxUs, incomeTax, rothLimit, taxable, topRate } from './rules'

const d = (n: number) => n * 100
const single = { income: d(80_000), filing: 'single' as const }

describe('federal tax for 2027', () => {
  it('income', () => {
    expect(taxable(d(80_000), 'single')).toBe(d(63_400))
    // 10% of 12,800, 12% of 39,225 and 22% of 11,375.
    expect(Math.round(incomeTax(d(63_400), 'single'))).toBe(d(1280 + 4707 + 2502.5))
    expect([topRate(d(80_000), 'single'), topRate(d(80_000), 'joint'), topRate(0, 'single')]).toEqual([0.22, 0.12, 0.1])
  })
  it('gains', () => {
    expect(gainsTaxUs(d(10_000), 0, d(80_000), 'single')).toBe(d(1500))
    expect(gainsTaxUs(0, d(10_000), d(80_000), 'single')).toBe(d(2200))
    // Taxable pay of 43,400 leaves 7,650 of gains untaxed.
    expect(gainsTaxUs(d(10_000), 0, d(60_000), 'single')).toBe(d((10_000 - 7_650) * 0.15))
    // A short loss takes from a long gain; a loss left over takes at most 3,000 off pay.
    expect(gainsTaxUs(d(10_000), d(-4_000), d(80_000), 'single')).toBe(d(900))
    expect(gainsTaxUs(d(-9_000), 0, d(80_000), 'single')).toBe(d(-660))
    expect(gainsTaxUs(d(10_000), 0, 0, 'single')).toBe(0)
    expect(gainsTaxUs(d(10_000), 0, d(300_000), 'single')).toBe(d(1880))
  })
  it('a Roth shrinks with income', () => expect([150, 165.5, 180].map((k) => rothLimit(d(k * 1000), 30, 'single'))).toEqual([d(7500), d(3750), 0]))
})

describe('plans', () => {
  const k = { start: 0, salary: d(100_000), share: 0.04, match: 0.5, upTo: 0.06, raise: 0, age: 30, until: 31, rate: 0, roth: false, later: 0.12, inflation: 0 }
  it('401(k): match, what is missed, and the limit', () => {
    expect(k401Plan(k)).toMatchObject({ you: d(4000), employer: d(2000), worth: d(6000), tax: d(720), now: { missed: d(1000), capped: false } })
    expect(k401Plan({ ...k, share: 0.5 })).toMatchObject({ you: d(25_500), employer: d(3000), now: { capped: true, missed: 0 } })
    expect(k401Plan({ ...k, share: 0.5, age: 61, until: 62 }).you).toBe(d(37_250))
    expect(k401Plan({ ...k, roth: true }).tax).toBe(d(240))
  })
  it('limits hold as the years pass', () => {
    expect(iraPlan({ start: 0, yearly: d(20_000), age: 49, until: 51, rate: 0, roth: true, later: 0.1 }).worth).toBe(d(7500 + 8600))
    expect(hsaPlan({ start: 0, yearly: d(20_000), family: false, age: 54, years: 2, rate: 0 }).worth).toBe(d(4500 + 5500))
  })
  it('a year of growth is taxed as short', () => {
    const p = brokeragePlan({ start: 0, monthly: d(1000), step: 0, years: 1, rate: 0.1, ...single })
    expect(p.tax).toBe(Math.round((p.worth - p.paid) * 0.22))
  })
  it('interest is taxed each year', () => expect(savingsPlan({ start: d(10_000), monthly: 0, years: 2, rate: 0.05, ...single }).keep).toBe(Math.round(d(10_000) * 1.039 ** 2)))
  it('puts the match first and savings last', () => expect(usSideBySide(d(300), 30, { fund: 0.07, save: 0.04, later: 0.12, match: 0.5, ...single }).map((s) => s.id)).toEqual(['k401', 'hsa', 'ira', 'fund', 'save']))
})

it('Social Security: the 2027 formula, early and late', () => {
  // 0.9 × 1,340 + 0.32 × (6,666.67 − 1,340)
  expect(socialSecurity(d(80_000), 67, 67)).toBe(d(2910))
  expect(socialSecurity(d(80_000), 67, 62)).toBe(d(2037))
  expect(socialSecurity(d(80_000), 67, 70)).toBe(d(3609))
  expect(socialSecurity(d(80_000), 30, 67)).toBe(0)
})
