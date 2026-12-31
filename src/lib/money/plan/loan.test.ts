import { describe, expect, it } from 'vitest'
import { emiFor, loanOrFund, loanPlan, monthsAt } from './loan'

const rs = (n: number) => n * 100
const lakh = (n: number) => rs(n * 100_000)
const home = { amount: lakh(50), rate: 0.086, years: 20, extra: 0 }

describe('a home loan', () => {
  it('has the usual monthly payment, to the next rupee', () => {
    // Rs 50 lakh at 8.5% for 20 years is Rs 43,391 in every bank's calculator.
    expect(Math.abs(emiFor(lakh(50), 0.085, 20) - rs(43_391))).toBeLessThanOrEqual(rs(1))
    expect(emiFor(lakh(12), 0, 10)).toBe(rs(10_000))
  })
  it('is paid off on time, every rupee accounted for', () => {
    const p = loanPlan(home)
    expect(p.months).toBe(240)
    expect(p.years).toHaveLength(20)
    expect(p.years.at(-1)!.left).toBe(0)
    expect(p.years.reduce((n, y) => n + y.principal, 0)).toBe(home.amount)
    expect(p.years.reduce((n, y) => n + y.interest, 0)).toBe(p.interest)
    expect(p.years[0].interest).toBeGreaterThan(p.years[0].principal * 3)
  })
  it('ends sooner and costs less when more is paid', () => {
    const plain = loanPlan(home)
    const more = loanPlan({ ...home, extra: rs(10_000) })
    expect(more.emi).toBe(plain.emi)
    expect(more.months).toBeLessThan(170)
    expect(more.interest).toBeLessThan(plain.interest)
    expect(more.years.reduce((n, y) => n + y.principal + y.extra, 0)).toBe(home.amount)
    expect(loanPlan({ ...home, extra: lakh(60) }).months).toBe(1)
  })
  it('says how much longer the same payment takes at a higher rate, and when it never ends', () => {
    const { emi } = loanPlan(home)
    expect(monthsAt(home.amount, home.rate, emi)).toBe(240)
    expect(monthsAt(home.amount, 0.091, emi)).toBeGreaterThan(255)
    expect(monthsAt(home.amount, 0.11, emi)).toBeNull()
  })
})

describe('the loan first, or a fund', () => {
  const more = { ...home, extra: rs(10_000) }
  it('is even a little above the loan’s own yearly rate, since the fund’s gains are taxed', () => {
    const { even } = loanOrFund(more, 0.1)
    const yearly = (1 + home.rate / 12) ** 12 - 1
    expect(even).toBeGreaterThan(yearly)
    expect(even).toBeLessThan(yearly + 0.015)
    const at = loanOrFund(more, even)
    expect(Math.abs(at.fund - at.loanFirst) / at.fund).toBeLessThan(0.001)
  })
  it('favours the fund above that growth and the loan below it', () => {
    const high = loanOrFund(more, 0.13)
    const low = loanOrFund(more, 0.06)
    expect(high.fund).toBeGreaterThan(high.loanFirst)
    expect(low.fund).toBeLessThan(low.loanFirst)
  })
  it('loses nothing on the way: with no growth, the loan first is ahead by the interest saved', () => {
    const { loanFirst, fund } = loanOrFund(more, 0)
    expect(fund).toBe(rs(10_000) * 240)
    const saved = loanPlan(home).interest - loanPlan(more).interest
    // The payment is rounded up to a rupee, which 240 of them turn into a few hundred.
    expect(Math.abs(loanFirst - fund - saved)).toBeLessThan(rs(1_000))
  })
})
