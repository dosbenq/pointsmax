import { describe, expect, it } from 'vitest'
import { cardBacks } from './card-backs'
import { cardYear, carriedFor } from './cards'
import { epfMonth, epfPlan, epfTax, fdPlan, fundPlan, growthTakesOver, inTodaysMoney, moneyYear, monthlyFor, npsLeast, npsPlan, paidInTodaysMoney, ppfEnds, ppfPartFrom, ppfPlan, sideBySide, ssyPlan } from './plans'
import { mixOf } from './spending'
import { enoughFor, paysOut, together } from './together'

const rs = (n: number) => n * 100
const lakh = (n: number) => rs(n * 100_000)

describe('PPF', () => {
  it('matches the published Rs 40.68 lakh for Rs 1.5 lakh each April over 15 years at 7.1%', () => {
    const p = ppfPlan({ start: 0, yearly: lakh(1.5), when: 'april', years: 15 })
    expect(p.paid).toBe(lakh(22.5))
    expect(Math.abs(p.worth - rs(40_68_209))).toBeLessThan(rs(20))
    expect(p.tax).toBe(0)
  })
  it('gives less when paid month by month, and never takes more than the yearly limit', () => {
    const april = ppfPlan({ start: 0, yearly: lakh(1.5), when: 'april', years: 15 })
    const monthly = ppfPlan({ start: 0, yearly: lakh(1.5), when: 'monthly', years: 15 })
    expect(monthly.paid).toBe(april.paid)
    expect(monthly.worth).toBeLessThan(april.worth)
    expect(ppfPlan({ start: 0, yearly: lakh(9), when: 'april', years: 15 }).paid).toBe(lakh(22.5))
  })
  it('knows when a running account comes free: fifteen years from the March after it was opened, then five at a time', () => {
    expect([moneyYear('2026-12-31'), moneyYear('2027-03-31'), moneyYear('2027-04-01')]).toEqual([2026, 2026, 2027])
    expect(ppfEnds(2019, 2026)).toBe(2035)
    expect(ppfEnds(2011, 2026)).toBe(2027)
    expect(ppfEnds(2010, 2026)).toBe(2031)
    expect(ppfEnds(2005, 2026)).toBe(2031)
    expect(ppfEnds(2004, 2026)).toBe(2030)
    expect(ppfPartFrom(2019)).toBe(2025)
  })
  it('takes this year’s payment in a running account as made, and adds only its interest', () => {
    const p = ppfPlan({ start: lakh(10), yearly: lakh(1.5), when: 'april', years: 3, running: true })
    expect(p.years.map((y) => y.added)).toEqual([0, lakh(1.5), lakh(1.5)])
    expect(p.years[0]).toMatchObject({ grew: rs(71_000), worth: rs(10_71_000) })
    // The same as a new account of the same age.
    const whole = ppfPlan({ start: 0, yearly: lakh(1.5), when: 'april', years: 15 })
    const rest = ppfPlan({ start: whole.years[6].worth + lakh(1.5), yearly: lakh(1.5), when: 'april', years: 8, running: true })
    expect(rest.worth).toBe(whole.worth)
  })
})

describe('mutual funds', () => {
  it('matches the usual SIP formula when payments come first in the month', () => {
    const i = 1.12 ** (1 / 12) - 1
    const expected = 10_000 * (((1 + i) ** 120 - 1) / i) * (1 + i)
    const p = fundPlan({ start: 0, monthly: rs(10_000), step: 0, years: 10, rate: 0.12 })
    expect(Math.abs(p.worth - rs(expected))).toBeLessThan(rs(1))
    expect(p.paid).toBe(lakh(12))
  })
  it('grows a lump sum by compound interest, and taxes the gain above Rs 1.25 lakh with cess', () => {
    const p = fundPlan({ start: lakh(10), monthly: 0, step: 0, years: 10, rate: 0.1 })
    expect(Math.abs(p.worth - lakh(10 * 1.1 ** 10))).toBeLessThan(rs(1))
    expect(Math.abs(p.tax - (p.worth - lakh(10) - lakh(1.25)) * 0.13)).toBeLessThan(rs(1))
    expect(p.keep + p.tax).toBe(p.worth)
  })
  it('owes nothing when there is no growth, and no years is just what is there', () => {
    expect(fundPlan({ start: 0, monthly: rs(5_000), step: 0, years: 5, rate: 0 })).toMatchObject({ paid: lakh(3), worth: lakh(3), tax: 0 })
    expect(fundPlan({ start: lakh(2), monthly: rs(5_000), step: 0, years: 0, rate: 0.1 })).toMatchObject({ worth: lakh(2), paid: lakh(2), tax: 0, years: [] })
  })
  it('pays more each year with a step up', () => {
    expect(fundPlan({ start: 0, monthly: rs(10_000), step: 0.1, years: 3, rate: 0 }).years.map((y) => y.added)).toEqual([lakh(1.2), lakh(1.32), lakh(1.452)])
  })
  it('works back from a target to within a payment of Rs 100', () => {
    const on = { start: lakh(2), step: 0.05, years: 12, rate: 0.1 }
    const monthly = monthlyFor(lakh(100), on)
    expect(fundPlan({ ...on, monthly }).keep).toBeGreaterThanOrEqual(lakh(100))
    expect(fundPlan({ ...on, monthly: monthly - rs(100) }).keep).toBeLessThan(lakh(100))
    expect(monthlyFor(lakh(1), on)).toBe(0)
  })
  it('finds the year growth adds more than you do', () => {
    const p = fundPlan({ start: 0, monthly: rs(10_000), step: 0, years: 20, rate: 0.1 })
    const y = growthTakesOver(p)!
    expect(y.grew).toBeGreaterThan(y.added)
    expect(p.years[y.year - 2].grew).toBeLessThanOrEqual(p.years[y.year - 2].added)
    expect(growthTakesOver(fundPlan({ start: 0, monthly: rs(10_000), step: 0, years: 3, rate: 0.1 }))).toBeNull()
  })
})

describe('EPF', () => {
  it('splits the employer’s 12% between the account and the pension, which stops at a pay of Rs 25,000', () => {
    expect(epfMonth(rs(25_000))).toEqual({ you: rs(3_000), pension: rs(2_082.5), employer: rs(917.5) })
    expect(epfMonth(rs(1_00_000))).toEqual({ you: rs(12_000), pension: rs(2_082.5), employer: rs(9_917.5) })
  })
  it('adds up to what both put in', () => {
    const p = epfPlan({ start: lakh(1), basic: rs(50_000), raise: 0.08, years: 5, slab: 0.3 })
    expect(p.paid).toBe(lakh(1) + p.you + p.employer)
    expect(p.worth).toBeGreaterThan(p.paid)
    expect(p.tax).toBe(0)
  })
  it('taxes interest on your own payments above Rs 2.5 lakh a year, from the year they pass it', () => {
    expect(epfPlan({ start: 0, basic: lakh(1.5), raise: 0.08, years: 10, slab: 0.3 }).taxedFrom).toBe(3)
    expect(epfTax([lakh(2.5), lakh(2.5)], 0.0825, 0.3)).toEqual({ tax: 0, from: null })
    const one = epfTax([lakh(3.5)], 0.08, 0.3)
    expect(Math.abs(one.tax - lakh(1) * 0.08 * (6.5 / 12) * 0.312)).toBeLessThan(rs(1))
  })
})

describe('NPS', () => {
  it('asks for a pension only as far as the rules do', () => {
    expect(npsLeast(lakh(8))).toBe(0)
    expect(npsLeast(lakh(12))).toBe(0.2)
    expect(npsLeast(lakh(7.4))).toBe(0)
    expect(npsLeast(lakh(50))).toBe(0.2)
  })
  it('taxes only what is taken beyond 60%', () => {
    const at = (pensionShare: number) => npsPlan({ start: 0, monthly: rs(10_000), step: 0, age: 30, until: 60, rate: 0.1, pensionShare, pensionRate: 0.06, slab: 0.3 })
    const least = at(0)
    expect(least.lump + least.buys).toBe(least.worth)
    expect(least.buys / least.worth).toBeCloseTo(0.2, 6)
    expect(Math.abs(least.tax - least.worth * 0.2 * 0.312)).toBeLessThan(rs(1))
    expect(at(0.4).tax).toBe(0)
    expect(Math.abs(at(0.4).pension - (at(0.4).worth * 0.4 * 0.06) / 12)).toBeLessThan(rs(1))
  })
})

describe('deposits and Sukanya Samriddhi', () => {
  it('compounds a deposit every quarter and taxes the interest at the slab', () => {
    const p = fdPlan({ start: lakh(1), monthly: 0, years: 1, rate: 0.08, slab: 0.3 })
    expect(Math.abs(p.worth - lakh(1.02 ** 4))).toBeLessThan(rs(1))
    expect(p.tax).toBeGreaterThan(0)
    expect(fdPlan({ start: lakh(1), monthly: 0, years: 1, rate: 0.08, slab: 0 }).tax).toBe(0)
  })
  it('pays into Sukanya Samriddhi for 15 years of its 21', () => {
    const p = ssyPlan({ start: 0, yearly: lakh(1.5), when: 'april' })
    expect(p.years).toHaveLength(21)
    expect(p.paid).toBe(lakh(22.5))
    expect(p.years[20].added).toBe(0)
    const rest = ssyPlan({ start: p.years[4].worth + lakh(1.5), yearly: lakh(1.5), when: 'april', run: 5 })
    expect(rest.years).toHaveLength(16)
    expect(rest.worth).toBe(p.worth)
    expect(ssyPlan({ start: lakh(40), yearly: lakh(1.5), when: 'april', run: 17 }).years.map((y) => y.added)).toEqual([0, 0, 0, 0])
  })
})

it('puts the same money side by side, up to what PPF takes', () => {
  const rows = sideBySide(rs(20_000), 15, { fund: 0.1, nps: 0.1, fd: 0.065 }, 0.3)
  expect(rows.map((r) => r.keep)).toEqual([...rows.map((r) => r.keep)].sort((a, b) => b - a))
  expect(rows.find((r) => r.id === 'ppf')!.monthly).toBe(rs(12_500))
  expect(rows.find((r) => r.id === 'fund')!.paid).toBe(lakh(36))
  // What must buy a pension is not money in hand, so the same growth leaves NPS behind a fund.
  const nps = rows.find((r) => r.id === 'nps')!
  expect(nps.pension / (nps.keep + nps.pension + nps.tax)).toBeCloseTo(0.2, 5)
  expect(nps.keep).toBeLessThan(rows.find((r) => r.id === 'fund')!.keep)
  expect(rows.find((r) => r.id === 'epf')!.tax).toBe(0)
  expect(sideBySide(rs(50_000), 15, { fund: 0.1, nps: 0.1, fd: 0.065 }, 0.3).find((r) => r.id === 'epf')!.tax).toBeGreaterThan(lakh(15))
})

it('writes a later amount in today’s money', () => {
  expect(inTodaysMoney(rs(106), 1, 0.06)).toBe(rs(100))
  // A deposit made today is already in today's money, so prices can turn its interest into a loss.
  const fd = fdPlan({ start: lakh(1), monthly: 0, years: 5, rate: 0.065, slab: 0.3 })
  expect(paidInTodaysMoney(fd, 0.05, 0.5).at(-1)).toBe(lakh(1))
  expect(inTodaysMoney(fd.keep, 5, 0.05)).toBeLessThan(lakh(1))
})

describe('all of it together', () => {
  const input = { years: 20, inflation: 0.05, slab: 0.3, fund: { start: 0, monthly: rs(10_000), step: 0, rate: 0.1 }, nps: { start: 0, monthly: rs(5_000), step: 0, rate: 0.09 }, ppf: { start: 0, yearly: lakh(1.5) }, epf: { start: 0, basic: rs(50_000), raise: 0.05 }, fd: { start: lakh(1), monthly: 0, rate: 0.065 } }
  it('adds up what each calculator says, in today’s money, and only what is chosen', () => {
    const rows = together(input, ['fund', 'ppf'])
    const end = rows[19]
    expect(end.parts.fund).toBe(inTodaysMoney(fundPlan({ ...input.fund, years: 20 }).worth, 20, 0.05))
    expect(end.parts.ppf).toBe(inTodaysMoney(ppfPlan({ ...input.ppf, when: 'april', years: 20 }).worth, 20, 0.05))
    expect(end.total).toBe(end.parts.fund + end.parts.ppf)
    expect(together(input, [])[19].total).toBe(0)
  })
  it('takes a deposit’s tax out each year, and turns a month into what it needs and back', () => {
    const fd = fdPlan({ ...input.fd, years: 20, slab: 0.3 })
    expect(Math.abs(together(input, ['fd'])[19].parts.fd - inTodaysMoney(fd.keep, 20, 0.05))).toBeLessThan(rs(300))
    expect(paysOut(enoughFor(rs(60_000)))).toBe(rs(60_000))
  })
})

describe('cards', () => {
  const plain = (total: number) => mixOf(total, { groceries: 0, bills: 0, fuel: 0 })
  const backs = cardBacks()
  it('uses only what each bank states, never a value for a mile', () => {
    expect(backs.length).toBeGreaterThan(10)
    const infinia = backs.find((c) => c.slug === 'hdfc-infinia')!
    expect(infinia.best.per100).toBeCloseTo(3.333, 3)
    expect(infinia.plain!.per100).toBeCloseTo(1, 3)
    expect(infinia.fee).toBe(rs(14_750))
    for (const c of backs) expect(c.best.per100, c.slug).toBeLessThan(12)
  })
  it('takes the fee away until the year’s spending waives it', () => {
    const infinia = backs.find((c) => c.slug === 'hdfc-infinia')!
    const some = cardYear(infinia, plain(rs(50_000)), 'best')
    expect(some).toMatchObject({ back: rs(20_000), fee: rs(14_750), waived: false, net: rs(5_250) })
    expect(cardYear(infinia, plain(lakh(1)), 'best')).toMatchObject({ fee: 0, waived: true })
    expect(cardYear(infinia, plain(rs(1_000)), 'best').monthly).toBe(0)
  })
  it('shows what carrying a balance costs, with GST on the interest', () => {
    expect(carriedFor(rs(10_000), 0.035, 1)).toBe(rs(413))
  })
})
