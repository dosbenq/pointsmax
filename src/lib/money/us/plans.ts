// What regular saving comes to in each of America's usual places, a month at
// a time, then taxed the way each one is. Federal tax only. Pure; cents. Not a
// forecast: the growth is the visitor's own guess.

import type { Plan, PlanYear } from '../plan/plans'
import { gainsTaxUs, hsaLimit, iraLimit, K401, k401Limit, SOCIAL, topRate, type Filing } from './rules'

export type UsPlanId = 'fund' | 'k401' | 'ira' | 'hsa' | 'c529' | 'save'

const perMonth = (yearly: number): number => (1 + yearly) ** (1 / 12) - 1

/** `put` says what goes in on the first of each month of a year, by anyone. */
function run(start: number, years: number, rate: number, put: (y: number) => number, taxEachYear = 0): { years: PlanYear[]; worth: number; paid: number; taxed: number; lastWorth: number; lastPaid: number } {
  const r = perMonth(rate)
  const out: PlanYear[] = []
  let [worth, paid, taxed, lastWorth, lastPaid] = [start, start, 0, 0, 0]
  for (let y = 1; y <= years; y++) {
    const each = put(y)
    const before = worth
    lastWorth = 0
    for (let m = 0; m < 12; m++) {
      worth = (worth + each) * (1 + r)
      lastWorth = (lastWorth + each) * (1 + r)
    }
    lastPaid = each * 12
    const tax = (worth - before - lastPaid) * taxEachYear
    worth -= tax
    taxed += tax
    paid += lastPaid
    out.push({ year: y, paid: Math.round(paid), worth: Math.round(worth), added: Math.round(lastPaid), grew: Math.round(worth - before - lastPaid) })
  }
  return { years: out, worth: Math.round(worth), paid: Math.round(paid), taxed: Math.round(taxed), lastWorth, lastPaid }
}

const plan = (r: ReturnType<typeof run>, tax: number): Plan => ({ years: r.years, paid: r.paid, worth: r.worth, tax: Math.round(tax), keep: r.worth - Math.round(tax) })

export interface Who {
  /** A year's income before tax, the household's when filing together. */
  income: number
  filing: Filing
}

/** Index funds in an ordinary brokerage account, sold all at once at the end. */
export function brokeragePlan(i: { start: number; monthly: number; step: number; years: number; rate: number } & Who): Plan {
  const r = run(i.start, i.years, i.rate, (y) => i.monthly * (1 + i.step) ** (y - 1))
  const short = Math.max(0, r.lastWorth - r.lastPaid)
  return plan(r, gainsTaxUs(Math.max(0, r.worth - r.paid - short), short, i.income, i.filing))
}

export interface K401Input {
  start: number
  /** A year's pay before tax. */
  salary: number
  /** The share of pay put in, and the employer's: `match` of it, on up to `upTo` of pay. */
  share: number
  match: number
  upTo: number
  raise: number
  age: number
  until: number
  rate: number
  roth: boolean
  /** What withdrawals are taxed at, later. */
  later: number
  /** The limits are raised with prices, so they rise here too. */
  inflation: number
}
export interface K401Plan extends Plan {
  you: number
  employer: number
  /** This year's: what comes out of pay, what the employer adds, and what more they would add. */
  now: { you: number; employer: number; missed: number; capped: boolean }
}

export function k401Plan(i: K401Input): K401Plan {
  let [you, employer] = [0, 0]
  const at = (y: number) => {
    const pay = i.salary * (1 + i.raise) ** (y - 1)
    const lift = (1 + i.inflation) ** (y - 1)
    const most = k401Limit(i.age + y - 1) * lift
    const counted = Math.min(pay, K401.pay * lift)
    const mine = Math.min(pay * i.share, most)
    const theirs = Math.min(counted * Math.min(mine / (pay || 1), i.upTo) * i.match, Math.max(0, K401.all * lift - mine))
    return { mine, theirs, capped: pay * i.share > most, missed: Math.max(0, Math.min(most / (pay || 1), i.upTo) - mine / (pay || 1)) * counted * i.match }
  }
  const r = run(i.start, Math.max(1, i.until - i.age), i.rate, (y) => {
    const { mine, theirs } = at(y)
    you += mine
    employer += theirs
    return (mine + theirs) / 12
  })
  const first = at(1)
  // The employer's part is taxed later even beside a Roth, unless the plan offers otherwise.
  const taxed = i.roth ? r.worth * (employer / (you + employer + i.start || 1)) : r.worth
  return { ...plan(r, taxed * i.later), you: Math.round(you), employer: Math.round(employer), now: { you: Math.round(first.mine), employer: Math.round(first.theirs), missed: Math.round(first.missed), capped: first.capped } }
}

/** An IRA, paid in month by month. Traditional: what goes in is taken off this year's tax, and all of it is taxed later. */
export const iraPlan = (i: { start: number; yearly: number; age: number; until: number; rate: number; roth: boolean; later: number }): Plan => {
  const r = run(i.start, Math.max(1, i.until - i.age), i.rate, (y) => Math.min(i.yearly, iraLimit(i.age + y - 1)) / 12)
  return plan(r, i.roth ? 0 : r.worth * i.later)
}

/** An HSA, kept invested and spent on health in the end, which is never taxed. */
export const hsaPlan = (i: { start: number; yearly: number; family: boolean; age: number; years: number; rate: number }): Plan =>
  plan(run(i.start, i.years, i.rate, (y) => Math.min(i.yearly, hsaLimit(i.family, i.age + y - 1)) / 12), 0)

/** A 529 plan, spent on school. */
export const collegePlan = (i: { start: number; monthly: number; years: number; rate: number }): Plan => plan(run(i.start, i.years, i.rate, () => i.monthly), 0)

/** A savings account or a CD: interest is taxed as income every year. */
export function savingsPlan(i: { start: number; monthly: number; years: number; rate: number } & Who): Plan {
  const r = run(i.start, i.years, i.rate, () => i.monthly, topRate(i.income, i.filing))
  return { years: r.years, paid: r.paid, worth: r.worth, tax: r.taxed, keep: r.worth }
}

/** The same pay, before tax, sent to each place: what is the visitor's after every tax, now and later. */
export function usSideBySide(monthly: number, years: number, i: { fund: number; save: number; later: number; match: number } & Who): { id: UsPlanId; goesIn: number; keep: number }[] {
  const after = monthly * (1 - topRate(i.income, i.filing))
  const roth = run(0, years, i.fund, () => after).worth
  const list: { id: UsPlanId; goesIn: number; keep: number }[] = [
    { id: 'k401', goesIn: monthly * (1 + i.match), keep: run(0, years, i.fund, () => monthly * (1 + i.match)).worth * (1 - i.later) },
    { id: 'hsa', goesIn: monthly, keep: run(0, years, i.fund, () => monthly).worth },
    { id: 'ira', goesIn: after, keep: roth },
    { id: 'fund', goesIn: after, keep: brokeragePlan({ start: 0, monthly: after, step: 0, years, rate: i.fund, ...i }).keep },
    { id: 'save', goesIn: after, keep: savingsPlan({ start: 0, monthly: after, years, rate: i.save, ...i }).keep },
  ]
  return list.map((x) => ({ ...x, goesIn: Math.round(x.goesIn), keep: Math.round(x.keep) })).sort((a, b) => b.keep - a.keep)
}

// ---------------------------------------------------------------------------
// Social Security
// ---------------------------------------------------------------------------

/** Work is taken to start at 22; the best 35 years count, and missing ones count as nothing. */
const STARTS = 22
export const CLAIM = { first: 62, last: 70 } as const

/** A month of it in today's money, for today's pay until `stop`. A rough figure: the real one is on ssa.gov. */
export function socialSecurity(salary: number, stop: number, claim: number): number {
  const worked = Math.min(35, Math.max(0, stop - STARTS))
  // Under ten years of work brings none.
  if (worked < 10) return 0
  const average = (Math.min(salary, SOCIAL.wageBase) / 12) * (worked / 35)
  const [a, b] = SOCIAL.bends
  const full = 0.9 * Math.min(average, a) + 0.32 * Math.max(0, Math.min(average, b) - a) + 0.15 * Math.max(0, average - b)
  const months = (Math.min(CLAIM.last, Math.max(CLAIM.first, claim)) - SOCIAL.full) * 12
  // 5/9 of a percent off a month for three years, 5/12 beyond; 2/3 of a percent on for each month of waiting.
  const times = months >= 0 ? 1 + (months * 2) / 300 : 1 - (Math.min(36, -months) * 5) / 900 - (Math.max(0, -months - 36) * 5) / 1200
  return Math.floor((full * times) / 100) * 100
}
