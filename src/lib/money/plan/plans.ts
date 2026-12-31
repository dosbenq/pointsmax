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

/** A rate of income tax with the cess that is always charged on top of it. */
const withCess = (slab: number): number => slab * (1 + GAINS.cess)

function finish(years: PlanYear[], start: number, tax: number): Plan {
  const last = years.at(-1)
  const worth = last?.worth ?? start
  return { years, paid: last?.paid ?? start, worth, tax: whole(tax), keep: worth - whole(tax) }
}

/** The first year in which growth adds more than was put in; null when it never does. */
export function growthTakesOver(plan: Plan): PlanYear | null {
  return plan.years.find((y) => y.added > 0 && y.grew > y.added) ?? null
}

/** Tax on share funds sold at once: gains held over a year, and gains of the last year. */
export const gainsTax = (long: number, short: number): number => (Math.max(0, short) * GAINS.short + Math.max(0, Math.max(0, long) - GAINS.longFree) * GAINS.long) * (1 + GAINS.cess)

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
  return finish(out, start, gainsTax(worth - paid - short, short))
}

/** What has to go in each month, to the next Rs 100, to have `target` left after tax. */
export function monthlyFor(target: number, on: Omit<FundInput, 'monthly'>): number {
  const enough = (hundreds: number) => fundPlan({ ...on, monthly: hundreds * 100_00 }).keep >= target
  if (on.years < 1 || enough(0)) return 0
  let high = 1
  while (!enough(high) && high < 1e9) high *= 2
  let low = high / 2
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2)
    if (enough(mid)) high = mid
    else low = mid
  }
  return high * 100_00
}

export interface PpfInput {
  start: number
  /** A year, up to Rs 1.5 lakh. */
  yearly: number
  /** 'april': all of it by 5 April. 'monthly': a twelfth by the 5th of each month. */
  when: 'april' | 'monthly'
  /** 15, or 5 more at a time. */
  years: number
  /** An account that is running: this year's payment is in `start` already, and only its interest is still to come. */
  running?: boolean
  rate?: number
}

/** The year a financial year began in: April 2026 to March 2027 is 2026. */
export const moneyYear = (day: string): number => Number(day.slice(0, 4)) - (Number(day.slice(5, 7)) < 4 ? 1 : 0)

/**
 * The April a PPF account comes free: fifteen years from the end of the year it
 * was opened in, or once that has passed, the end of the five years it is in.
 */
export function ppfEnds(opened: number, now: number): number {
  const first = opened + PPF.years + 1
  return first > now ? first : first + Math.ceil((now + 1 - first) / PPF.block) * PPF.block
}

/** The first April part of a PPF account can be taken out: five years from the end of the year it was opened in. */
export const ppfPartFrom = (opened: number): number => opened + 6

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

export function ppfPlan({ start, yearly, when, years, running = false, rate = PPF.rate }: PpfInput): Plan {
  const each = Math.min(yearly, PPF.most)
  return finish(credited(start, years, rate, (y, m) => (running && y === 1 ? 0 : when === 'april' ? (m === 0 ? each : 0) : whole(each / 12))), start, 0)
}

/** Sukanya Samriddhi: paid in for 15 years, left to grow for 6 more. `run`: the years an account has already finished; null for a new one. */
export function ssyPlan({ start, yearly, when, run = null, rate = SSY.rate }: Omit<PpfInput, 'years' | 'running'> & { run?: number | null }): Plan {
  const each = Math.min(yearly, SSY.most)
  const done = Math.min(run ?? 0, SSY.years - 1)
  return finish(credited(start, SSY.years - done, rate, (y, m) => (y + done > SSY.paysFor || (run !== null && y === 1) ? 0 : when === 'april' ? (m === 0 ? each : 0) : whole(each / 12))), start, 0)
}

export interface EpfInput {
  start: number
  /** Basic pay and dearness allowance, a month. */
  basic: number
  /** How much more each year. */
  raise: number
  years: number
  rate?: number
  slab: number
}

/** The tax on EPF interest earned by your own payments above Rs 2.5 lakh a year, over all the years, and the first such year. */
export function epfTax(ownByYear: number[], rate: number, slab: number): { tax: number; from: number | null } {
  let over = 0
  let tax = 0
  let from: number | null = null
  ownByYear.forEach((own, i) => {
    const extra = Math.max(0, own - EPF.taxedAbove)
    if (extra && from === null) from = i + 1
    // Paid in monthly, so a year's extra earns for six and a half months of it on average.
    const interest = over * rate + (extra * rate * 6.5) / 12
    tax += interest * withCess(slab)
    over += extra + interest
  })
  return { tax: whole(tax), from }
}

/** What goes into the account in one month: from you, from your employer, and what the pension scheme takes. */
export function epfMonth(basic: number): { you: number; employer: number; pension: number } {
  const you = whole(basic * EPF.employee)
  const pension = whole(Math.min(basic, EPF.ceiling) * EPF.pension)
  return { you, employer: whole(basic * EPF.employer) - pension, pension }
}

export function epfPlan({ start, basic, raise, years, rate = EPF.rate, slab }: EpfInput): Plan & { you: number; employer: number; taxedFrom: number | null } {
  let you = 0
  let employer = 0
  const own = Array.from({ length: years }, () => 0)
  const rows = credited(start, years, rate, (y) => {
    const m = epfMonth(whole(basic * (1 + raise) ** (y - 1)))
    you += m.you
    own[y - 1] += m.you
    employer += m.employer
    return m.you + m.employer
  })
  const { tax, from } = epfTax(own, rate, slab)
  return { ...finish(rows, start, tax), you, employer, taxedFrom: from }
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
  const net = r * (1 - withCess(slab))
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
  return worth <= NPS.allUpTo ? 0 : NPS.pensionLeast
}

export function npsPlan({ start, monthly, step, age, until, rate, pensionShare, pensionRate, slab }: NpsInput): NpsPlan {
  const grown = fundPlan({ start, monthly, step, years: Math.max(0, until - age), rate })
  const least = npsLeast(grown.worth)
  const share = Math.min(1, Math.max(least, pensionShare))
  const buys = whole(grown.worth * share)
  const lump = grown.worth - buys
  const tax = whole(Math.max(0, lump - grown.worth * NPS.taxFree) * withCess(slab))
  return { years: grown.years, paid: grown.paid, worth: grown.worth, tax, keep: grown.worth - tax, lump, buys, pension: whole((buys * pensionRate) / 12), least }
}

/** What an amount `years` from now buys in today's money. */
export const inTodaysMoney = (amount: number, years: number, inflation: number): number => whole(amount / (1 + inflation) ** years)

/** Everything put in by the end of each year, each payment in the money of the day it was made. `mid` is how far into its year a usual payment falls. */
export function paidInTodaysMoney(plan: Plan, inflation: number, mid: number): number[] {
  let paid = plan.years.length ? plan.years[0].paid - plan.years[0].added : plan.paid
  return plan.years.map((y) => whole((paid += y.added / (1 + inflation) ** (y.year - 1 + mid))))
}

export interface SideBySide {
  id: PlanId
  /** What goes in each month: the same everywhere, up to what the place accepts. */
  monthly: number
  paid: number
  /** Yours to take, after tax. */
  keep: number
  /** Comes only as a pension, which is taxed as income each year. */
  pension: number
  tax: number
}

/** The same rupees a month in each place for the same years, by what is left to take after tax. */
export function sideBySide(monthly: number, years: number, rate: { fund: number; nps: number; fd: number }, slab: number): SideBySide[] {
  const capped = Math.min(monthly, whole(PPF.most / 12))
  const row = (id: PlanId, plan: Plan, each: number, pension = 0): SideBySide => ({ id, monthly: each, paid: plan.paid, keep: plan.keep - pension, pension, tax: plan.tax })
  const nps = npsPlan({ start: 0, monthly, step: 0, age: NPS.exitAge - years, until: NPS.exitAge, rate: rate.nps, pensionShare: 0, pensionRate: 0, slab })
  const epf = epfTax(Array.from({ length: years }, () => monthly * 12), EPF.rate, slab)
  return [
    row('fund', fundPlan({ start: 0, monthly, step: 0, years, rate: rate.fund }), monthly),
    row('nps', nps, monthly, nps.buys),
    row('epf', finish(credited(0, years, EPF.rate, () => monthly), 0, epf.tax), monthly),
    row('ppf', ppfPlan({ start: 0, yearly: capped * 12, when: 'monthly', years }), capped),
    row('fd', fdPlan({ start: 0, monthly, years, rate: rate.fd, slab }), monthly),
  ].sort((a, b) => b.keep - a.keep)
}
