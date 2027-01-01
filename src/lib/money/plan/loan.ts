// A home loan, month by month: what each payment is made of, what paying more
// ends sooner, and whether the same rupees would do better in a fund. Pure;
// amounts are paise, rates are yearly shares.

import { gainsTax } from './plans'
import { GAINS, HOME_LOAN } from './rules'

export interface LoanInput {
  /** Borrowed, or still owed. */
  amount: number
  rate: number
  years: number
  /** On top of the payment, every month. */
  extra: number
}

export interface LoanYear {
  year: number
  /** Of the year's payments: the bank's, the loan's, and the loan's from paying more. */
  interest: number
  principal: number
  extra: number
  /** Still owed when the year ends. */
  left: number
}

export interface LoanPlan {
  /** The set payment each month. */
  emi: number
  months: number
  interest: number
  years: LoanYear[]
}

/** The equal monthly payment that ends a loan on time, to the next rupee. */
export function emiFor(amount: number, rate: number, years: number): number {
  const n = years * 12
  const r = rate / 12
  return Math.ceil((r ? (amount * r) / (1 - (1 + r) ** -n) : amount / n) / 100) * 100
}

export function loanPlan({ amount, rate, years, extra }: LoanInput): LoanPlan {
  const emi = emiFor(amount, rate, years)
  const out: LoanYear[] = []
  let left = amount
  let months = 0
  let interest = 0
  while (left > 0 && months < years * 12) {
    const y: LoanYear = { year: out.length + 1, interest: 0, principal: 0, extra: 0, left: 0 }
    for (let m = 0; m < 12 && left > 0; m++) {
      const due = Math.round((left * rate) / 12)
      const own = Math.min(left, emi - due)
      const more = Math.min(left - own, extra)
      left -= own + more
      interest += due
      months++
      y.interest += due
      y.principal += own
      y.extra += more
    }
    y.left = left
    out.push(y)
  }
  return { emi, months, interest, years: out }
}

/** What a year's interest takes off that year's tax, for a home you live in under the old rules. `slab` 0: the new rules. */
export const taxOff = (interest: number, slab: number): number => Math.min(interest, HOME_LOAN.interestOff) * slab * (1 + GAINS.cess)

/** How long the same payment takes at another rate, in months; null when it no longer covers the interest. */
export function monthsAt(amount: number, rate: number, payment: number): number | null {
  const r = rate / 12
  if (!r) return Math.ceil(amount / payment)
  const share = (amount * r) / payment
  return share >= 1 ? null : Math.ceil(-Math.log(1 - share) / Math.log(1 + r))
}

/** Payments into a fund, one a month, all sold after the last: what is left after tax. */
function fundOf(payments: number[], rate: number, taxOn: (long: number, short: number) => number): number {
  const r = (1 + rate) ** (1 / 12) - 1
  let worth = 0
  let recent = 0
  let recentPaid = 0
  payments.forEach((p, i) => {
    worth = (worth + p) * (1 + r)
    if (i >= payments.length - 12) {
      recent = (recent + p) * (1 + r)
      recentPaid += p
    }
  })
  const paid = payments.reduce((n, p) => n + p, 0)
  const short = Math.max(0, recent - recentPaid)
  return Math.round(worth - taxOn(worth - paid - short, short))
}

export interface Either {
  /** Left after tax on the day the loan was first due to end, the extra having gone into the loan first, then the whole payment into the fund. */
  loanFirst: number
  /** The same, the extra having gone into the fund all along. */
  fund: number
  /** The growth a year at which the two are even. */
  even: number
}

/** The same extra rupees, two ways, over the loan's own years. Tax the interest saves goes into the fund as well, either way. */
export function loanOrFund(i: LoanInput, growth: number, slab = 0, taxOn: (long: number, short: number) => number = gainsTax): Either {
  const n = i.years * 12
  const plan = loanPlan(i)
  const plain = loanPlan({ ...i, extra: 0 })
  const off = (p: LoanPlan, m: number) => taxOff(p.years[Math.floor(m / 12)]?.interest ?? 0, slab) / 12
  const each = plan.emi + i.extra
  // The payment that clears the loan is smaller; what it leaves goes into the fund that month.
  const paidIn = plan.years.reduce((s, y) => s + y.interest + y.principal + y.extra, 0)
  const after = Array.from({ length: n }, (_, m) => (m < plan.months - 1 ? 0 : m === plan.months - 1 ? each * plan.months - paidIn : each) + off(plan, m))
  const along = Array.from({ length: n }, (_, m) => i.extra + off(plain, m))
  const at = (g: number) => ({ loanFirst: fundOf(after, g, taxOn), fund: fundOf(along, g, taxOn) })
  let low = 0
  let high = 0.4
  for (let k = 0; k < 40; k++) {
    const mid = (low + high) / 2
    const x = at(mid)
    if (x.fund >= x.loanFirst) high = mid
    else low = mid
  }
  return { ...at(growth), even: high }
}
