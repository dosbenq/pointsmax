// What regular saving comes to in each of India's usual places, worked out a
// month at a time the way each one really credits it, then taxed the way each
// one really is. Pure; amounts are paise. None of it is a forecast: a fund's
// rate is the visitor's own guess, and today's PPF or EPF rate can change.

import { EPF, GAINS, NPS, PPF, SSY } from './rules'

export type PlanId = 'fund' | 'ppf' | 'nps' | 'epf' | 'fd' | 'ssy'

export interface PlanYear {
  /** 1 is the end of the first year. */
  year: number
  /** Everything put in so far, by anyone. */
  paid: number
  /** Everything it is worth. */
  worth: number
  /** Put in during this year. */
  added: number
  /** Grown during this year. */
  grew: number
}

export interface Plan {
  years: PlanYear[]
  paid: number
  worth: number
  /** Tax if all of it is taken out at the end. */
  tax: number
  /** worth − tax. */
  keep: number
}

const perMonth = (yearly: number): number => (1 + yearly) ** (1 / 12) - 1
const whole = (n: number): number => Math.round(n)

function finish(years: PlanYear[], start: number, tax: number): Plan {
  const last = years.at(-1)
  const worth = last?.worth ?? start
  return { years, paid: last?.paid ?? start, worth, tax: whole(tax), keep: worth - whole(tax) }
}

/** The first year in which growth adds more than was put in; null when it never does. */
export function growthTakesOver(plan: Plan): PlanYear | null {
  return plan.years.find((y) => y.added > 0 && y.grew > y.added) ?? null
}

export interface FundInput {
  /** Already invested. */
  start: number
  monthly: number
  /** How much more each year: 0.1 is 10% more. */
  step: number
  years: number
  rate: number
}

/** A mutual fund: paid on the first of the month, growing at one steady rate, sold all at once at the end. */
export function fundPlan({ start, monthly, step, years, rate }: FundInput): Plan {
  const r = perMonth(rate)
  const out: PlanYear[] = []
  let worth = start
  let paid = start
  let recentWorth = 0
  let recentPaid = 0
  for (let y = 1; y <= years; y++) {
    const pay = whole(monthly * (1 + step) ** (y - 1))
    const before = worth
    recentWorth = 0
    recentPaid = pay * 12
    for (let m = 0; m < 12; m++) {
      worth = (worth + pay) * (1 + r)
      recentWorth = (recentWorth + pay) * (1 + r)
    }
    paid += pay * 12
    out.push({ year: y, paid, worth: whole(worth), added: pay * 12, grew: whole(worth - before - pay * 12) })
  }
  // The last twelve payments have been held for a year or less.
  const short = Math.max(0, recentWorth - recentPaid)
  const long = Math.max(0, worth - paid - short)
  const tax = (short * GAINS.short + Math.max(0, long - GAINS.longFree) * GAINS.long) * (1 + GAINS.cess)
  return finish(out, start, tax)
}

/** What has to go in each month to reach `target` before tax. */
export function monthlyFor(target: number, { start, step, years, rate }: Omit<FundInput, 'monthly'>): number {
  const unit = 1_000_00
  const without = fundPlan({ start, monthly: 0, step, years, rate }).worth
  const each = fundPlan({ start: 0, monthly: unit, step, years, rate }).worth
  return each ? Math.max(0, Math.ceil(((target - without) / each) * unit / 100_00) * 100_00) : 0
}

export interface PpfInput {
  start: number
  /** A year, up to Rs 1.5 lakh. */
  yearly: number
  /** 'april': all of it by 5 April. 'monthly': a twelfth by the 5th of each month. */
  when: 'april' | 'monthly'
  /** 15, or 5 more at a time. */
  years: number
  rate?: number
}

/** A government account: interest each month on what is there by the 5th, added once a year, to the rupee. */
function credited(start: number, years: number, rate: number, pay: (year: number, month: number) => number): PlanYear[] {
  const out: PlanYear[] = []
  let worth = start
  let paid = start
  for (let y = 1; y <= years; y++) {
    let interest = 0
    let added = 0
    for (let m = 0; m < 12; m++) {
      const p = pay(y, m)
      added += p
      worth += p
      interest += (worth * rate) / 12
    }
    const grew = Math.round(interest / 100) * 100
    worth += grew
    paid += added
    out.push({ year: y, paid, worth, added, grew })
  }
  return out
}

export function ppfPlan({ start, yearly, when, years, rate = PPF.rate }: PpfInput): Plan {
  const each = Math.min(yearly, PPF.most)
  return finish(credited(start, years, rate, (_, m) => (when === 'april' ? (m === 0 ? each : 0) : whole(each / 12))), start, 0)
}

/** Sukanya Samriddhi: paid in for 15 years, left to grow for 6 more. */
export function ssyPlan({ start, yearly, when, rate = SSY.rate }: Omit<PpfInput, 'years'>): Plan {
  const each = Math.min(yearly, SSY.most)
  return finish(credited(start, SSY.years, rate, (y, m) => (y > SSY.paysFor ? 0 : when === 'april' ? (m === 0 ? each : 0) : whole(each / 12))), start, 0)
}

export interface EpfInput {
  start: number
  /** Basic pay and dearness allowance, a month. */
  basic: number
  /** How much more each year. */
  raise: number
  years: number
  rate?: number
}

/** What goes into the account in one month: from you, from your employer, and what the pension scheme takes. */
export function epfMonth(basic: number): { you: number; employer: number; pension: number } {
  const you = whole(basic * EPF.employee)
  const pension = whole(Math.min(basic, EPF.ceiling) * EPF.pension)
  return { you, employer: whole(basic * EPF.employer) - pension, pension }
}

export function epfPlan({ start, basic, raise, years, rate = EPF.rate }: EpfInput): Plan & { you: number; employer: number } {
  let you = 0
  let employer = 0
  const rows = credited(start, years, rate, (y) => {
    const m = epfMonth(whole(basic * (1 + raise) ** (y - 1)))
    you += m.you
    employer += m.employer
    return m.you + m.employer
  })
  return { ...finish(rows, start, 0), you, employer }
}

export interface FdInput {
  start: number
  monthly: number
  years: number
  rate: number
  /** Your income tax rate. */
  slab: number
}

/** Fixed and recurring deposits: interest every quarter, taxed each year as income, out of the deposit itself. */
export function fdPlan({ start, monthly, years, rate, slab }: FdInput): Plan {
  const r = (1 + rate / 4) ** (1 / 3) - 1
  const net = r * (1 - slab)
  const out: PlanYear[] = []
  let worth = start
  let kept = start
  let paid = start
  for (let y = 1; y <= years; y++) {
    const before = worth
    for (let m = 0; m < 12; m++) {
      worth = (worth + monthly) * (1 + r)
      kept = (kept + monthly) * (1 + net)
    }
    paid += monthly * 12
    out.push({ year: y, paid, worth: whole(worth), added: monthly * 12, grew: whole(worth - before - monthly * 12) })
  }
  return finish(out, start, worth - kept)
}

export interface NpsInput {
  start: number
  monthly: number
  step: number
  /** Your age now, and when you stop. */
  age: number
  until: number
  rate: number
  /** The share that buys a pension; the rules set the least. */
  pensionShare: number
  /** What the pension pays a year for each rupee that buys it. */
  pensionRate: number
  slab: number
}

export interface NpsPlan extends Plan {
  /** Taken at once, before tax. */
  lump: number
  /** What buys the pension. */
  buys: number
  /** Paise a month, before tax. */
  pension: number
  /** The least share the rules let you put into a pension, for this amount. */
  least: number
}

/** The least share of an NPS account that has to stay behind for a pension, outside government jobs. */
export function npsLeast(worth: number): number {
  if (worth <= NPS.allUpTo) return 0
  if (worth <= NPS.middleUpTo) return Math.min(NPS.pensionLeast, 1 - NPS.middleTake / worth)
  return NPS.pensionLeast
}

export function npsPlan({ start, monthly, step, age, until, rate, pensionShare, pensionRate, slab }: NpsInput): NpsPlan {
  const grown = fundPlan({ start, monthly, step, years: Math.max(0, until - age), rate })
  const least = npsLeast(grown.worth)
  const share = Math.min(1, Math.max(least, pensionShare))
  const buys = whole(grown.worth * share)
  const lump = grown.worth - buys
  const tax = whole(Math.max(0, lump - grown.worth * NPS.taxFree) * slab)
  return { years: grown.years, paid: grown.paid, worth: grown.worth, tax, keep: grown.worth - tax, lump, buys, pension: whole((buys * pensionRate) / 12), least }
}

/** What an amount `years` from now buys in today's money. */
export const inTodaysMoney = (amount: number, years: number, inflation: number): number => whole(amount / (1 + inflation) ** years)

export interface SideBySide {
  id: PlanId
  /** What goes in each month: the same everywhere, up to what the place accepts. */
  monthly: number
  paid: number
  keep: number
  tax: number
}

/** The same rupees a month in each place for the same years, after tax. */
export function sideBySide(monthly: number, years: number, rate: { fund: number; nps: number; fd: number }, slab: number): SideBySide[] {
  const capped = Math.min(monthly, whole(PPF.most / 12))
  const row = (id: PlanId, plan: Plan, each: number): SideBySide => ({ id, monthly: each, paid: plan.paid, keep: plan.keep, tax: plan.tax })
  const nps = npsPlan({ start: 0, monthly, step: 0, age: NPS.exitAge - years, until: NPS.exitAge, rate: rate.nps, pensionShare: NPS.pensionLeast, pensionRate: 0, slab })
  return [
    row('fund', fundPlan({ start: 0, monthly, step: 0, years, rate: rate.fund }), monthly),
    row('nps', nps, monthly),
    row('epf', finish(credited(0, years, EPF.rate, () => monthly), 0, 0), monthly),
    row('ppf', ppfPlan({ start: 0, yearly: capped * 12, when: 'monthly', years }), capped),
    row('fd', fdPlan({ start: 0, monthly, years, rate: rate.fd, slab }), monthly),
  ].sort((a, b) => b.keep - a.keep)
}
