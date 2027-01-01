// The month being lived in: a plan of four numbers, and what is left of it.
// A statement says what happened; this says what can still be spent. Pure; paise.

import { addDays, addMonths, monthOf } from './dates'
import { everydayOn, isPartMonth, type Money } from './model'
import { REGIONS, type RegionId } from './region'
import { CATEGORIES, type CategoryId } from './payees'

/** What a month is meant to do. What none of it uses is kept. */
export interface MonthPlan {
  income: number
  /** Rent, bills, loans: what is decided ahead. */
  bills: number
  invest: number
  /** For food, shops, cabs and going out. */
  everyday: number
}

export const keptBy = (p: MonthPlan): number => p.income - p.bills - p.invest - p.everyday

const median = (list: number[]): number => {
  const v = [...list].sort((a, b) => a - b)
  const i = v.length >> 1
  return v.length ? (v.length % 2 ? v[i] : (v[i - 1] + v[i]) / 2) : 0
}
const round = (n: number, to: number): number => Math.round(Math.max(0, n) / to) * to

/** Whole months a statement covers from the first day, the latest six. */
const wholeMonths = (money: Money) => money.months.filter((m) => money.covered(`${m.month}-01`) && !isPartMonth(money, m.month)).slice(-6)

/** A plan worked out from the last whole months: the usual one. Null without any. */
export function usualPlan(money: Money, region: RegionId = 'in'): MonthPlan | null {
  const whole = wholeMonths(money)
  if (!whole.length) return null
  const usual = (pick: (m: (typeof whole)[number]) => number, to: number) => round(median(whole.map(pick)), REGIONS[region].size(to))
  const plan = { income: usual((m) => m.in, 100_00), bills: usual((m) => m.planned, 100_00), invest: usual((m) => m.invested, 100_00), everyday: usual((m) => m.everyday, 500_00) }
  return plan.income || plan.everyday ? plan : null
}

export interface DayOf {
  day: string
  spent: number
  when: 'past' | 'today' | 'ahead'
}

export interface CategoryNow {
  id: CategoryId
  spent: number
  /** The visitor's own limit for a month; null when there is none. */
  cap: number | null
}

export interface ThisMonth {
  month: string
  plan: MonthPlan
  /** The visitor set it. Otherwise it is their usual month. */
  own: boolean
  /** Everyday money gone so far. */
  spent: number
  /** Below zero: over. */
  left: number
  /** Today included. */
  daysLeft: number
  /** What each day left can take, in whole rupees; 0 when over. */
  perDay: number
  days: DayOf[]
  categories: CategoryNow[]
  /** Something is known about this month: a statement covers part of it, or a payment was added. */
  known: boolean
  /** The last day of this month a statement covers; null when none does. */
  readTo: string | null
}

/** Where this month stands. Null when there is neither a plan nor a usual month to go by. */
export function thisMonth(money: Money, plan: MonthPlan | null, caps: Partial<Record<CategoryId, number>>, today: string, region: RegionId = 'in'): ThisMonth | null {
  const goal = plan ?? usualPlan(money, region)
  if (!goal) return null
  const month = monthOf(today)
  const end = addDays(`${addMonths(month, 1)}-01`, -1)
  const days: DayOf[] = []
  for (let d = `${month}-01`; d <= end; d = addDays(d, 1)) days.push({ day: d, spent: d > today ? 0 : everydayOn(money, d), when: d < today ? 'past' : d === today ? 'today' : 'ahead' })
  const rows = money.rows.filter((r) => monthOf(r.date) === month && r.date <= today)
  // Refunds count, so this is the sum and not the days added up.
  const spent = Math.max(0, -rows.filter((r) => r.group === 'everyday').reduce((n, r) => n + r.amount, 0))
  const left = goal.everyday - spent
  const daysLeft = Number(end.slice(8)) - Number(today.slice(8)) + 1
  const read = days.filter((d) => d.day <= today && money.covered(d.day)).at(-1)?.day ?? null
  const categories = CATEGORIES.filter((c) => c.group === 'everyday').map((c): CategoryNow => ({ id: c.id, spent: Math.max(0, -rows.filter((r) => r.category === c.id).reduce((n, r) => n + r.amount, 0)), cap: caps[c.id] ?? null })).filter((c) => c.spent || c.cap !== null).sort((a, b) => b.spent - a.spent || (b.cap ?? 0) - (a.cap ?? 0))
  return { month, plan: goal, own: plan !== null, spent, left, daysLeft, perDay: Math.max(0, Math.floor(left / daysLeft / 100) * 100), days, categories, known: read !== null || rows.length > 0, readTo: read }
}

/** The usual month of each everyday category, to suggest a limit from. */
export function usualByCategory(money: Money, region: RegionId = 'in'): Partial<Record<CategoryId, number>> {
  const whole = wholeMonths(money)
  if (!whole.length) return {}
  return Object.fromEntries(CATEGORIES.filter((c) => c.group === 'everyday').map((c) => [c.id, round(median(whole.map((m) => m.categories.find((x) => x.id === c.id)?.spent ?? 0)), REGIONS[region].size(100_00))] as const).filter(([, n]) => n > 0))
}
