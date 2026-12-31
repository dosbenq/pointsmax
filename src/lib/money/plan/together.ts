// Every place to save on one line of years, in today's money, beside what a
// month costs. Pure; paise.

import { EPF, GAINS } from './rules'
import { epfPlan, fdPlan, fundPlan, inTodaysMoney, ppfPlan, type PlanId } from './plans'

export type TogetherId = Exclude<PlanId, 'ssy'>
/** From the foot of a bar to its top: the steadiest first. */
export const TOGETHER: TogetherId[] = ['fd', 'ppf', 'epf', 'nps', 'fund']

/** The share taken out in a year that savings are meant to last a long retirement on. A rule of thumb, not a promise. */
export const TAKE = 0.035

export interface TogetherInput {
  years: number
  inflation: number
  slab: number
  fund: { start: number; monthly: number; step: number; rate: number }
  nps: { start: number; monthly: number; step: number; rate: number }
  ppf: { start: number; yearly: number }
  epf: { start: number; basic: number; raise: number }
  fd: { start: number; monthly: number; rate: number }
}

export interface TogetherYear {
  year: number
  parts: Record<TogetherId, number>
  total: number
}

/** What each place holds at the end of each year, in today's money. Those not in `on` count as nothing. */
export function together(i: TogetherInput, on: readonly TogetherId[]): TogetherYear[] {
  const years = i.years
  const net = i.fd.rate * (1 - i.slab * (1 + GAINS.cess))
  const plans: Record<TogetherId, () => { year: number; worth: number }[]> = {
    fund: () => fundPlan({ ...i.fund, years }).years,
    nps: () => fundPlan({ ...i.nps, years }).years,
    ppf: () => ppfPlan({ ...i.ppf, when: 'april', years }).years,
    epf: () => epfPlan({ ...i.epf, years, rate: EPF.rate, slab: i.slab }).years,
    fd: () => fdPlan({ start: i.fd.start, monthly: i.fd.monthly, years, rate: net, slab: 0 }).years,
  }
  const rows = Object.fromEntries(TOGETHER.map((id) => [id, on.includes(id) ? plans[id]() : null])) as Record<TogetherId, { year: number; worth: number }[] | null>
  return Array.from({ length: years }, (_, y) => {
    const parts = Object.fromEntries(TOGETHER.map((id) => [id, inTodaysMoney(rows[id]?.[y].worth ?? 0, y + 1, i.inflation)])) as Record<TogetherId, number>
    return { year: y + 1, parts, total: TOGETHER.reduce((n, id) => n + parts[id], 0) }
  })
}

/** What has to be there for a month like this one to be paid out of it. */
export const enoughFor = (month: number): number => Math.round((month * 12) / TAKE)
/** What an amount pays out in a month. */
export const paysOut = (total: number): number => Math.round((total * TAKE) / 12)
