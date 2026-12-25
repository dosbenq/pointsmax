// What no statement covers, typed in by the visitor, and what it all comes to:
// net worth, goals, and where steady saving could lead. Pure; paise.

import { addMonths, monthOf } from './dates'
import type { Money } from './model'
import type { Portfolio } from './portfolio'

export type OwnKind = 'epf' | 'ppf' | 'nps' | 'fd' | 'gold' | 'property' | 'other' | 'loan'

export const OWN_KINDS: { id: OwnKind; name: string }[] = [
  { id: 'epf', name: 'EPF' },
  { id: 'ppf', name: 'PPF' },
  { id: 'nps', name: 'NPS' },
  { id: 'fd', name: 'Fixed deposit' },
  { id: 'gold', name: 'Gold' },
  { id: 'property', name: 'Property' },
  { id: 'other', name: 'Something else' },
  { id: 'loan', name: 'Loan' },
]
export const ownKindName = (id: OwnKind): string => OWN_KINDS.find((k) => k.id === id)!.name

export interface OwnItem {
  id: string
  kind: OwnKind
  name: string
  /** Paise, always positive; a loan is taken away. */
  value: number
  /** The day it was last typed in. */
  on: string
  /** When a deposit ends. */
  matures: string | null
}

/** Money set aside for something. `months`: a cushion, counted in months of real spending. */
export interface Goal {
  id: string
  name: string
  /** Paise, or a number of months. */
  target: number
  unit: 'amount' | 'months'
  /** "2028-06"; null when there is no date. */
  by: string | null
  /** What counts towards it: "bank", "h:<holding key>" or "o:<own item id>". */
  from: string[]
}

export interface WorthPart {
  id: string
  name: string
  value: number
  asOf: string
  /** Where the figure comes from. */
  from: 'portfolio' | 'bank' | 'typed'
  kind: OwnKind | 'portfolio' | 'bank'
}

export interface NetWorth {
  has: WorthPart[]
  owes: WorthPart[]
  total: number
}

export function netWorth(money: Money, portfolio: Portfolio | null, own: OwnItem[]): NetWorth | null {
  const banks = money.accounts.filter((a) => a.balance !== null)
  const parts: WorthPart[] = [
    ...(portfolio ? [{ id: 'portfolio', name: 'Shares, funds and bonds', value: portfolio.total, asOf: portfolio.points.at(-1)!.asOf, from: 'portfolio' as const, kind: 'portfolio' as const }] : []),
    ...(banks.length ? [{ id: 'bank', name: banks.length === 1 ? 'Bank account' : `${banks.length} bank accounts`, value: banks.reduce((n, a) => n + a.balance!, 0), asOf: banks.map((a) => a.to).sort()[0], from: 'bank' as const, kind: 'bank' as const }] : []),
    ...own.map((o) => ({ id: `o:${o.id}`, name: o.name || ownKindName(o.kind), value: o.value, asOf: o.on, from: 'typed' as const, kind: o.kind })),
  ]
  if (!parts.length) return null
  const loans = new Set(own.filter((o) => o.kind === 'loan').map((o) => `o:${o.id}`))
  // An overdrawn account is money owed.
  const owed = (p: WorthPart) => loans.has(p.id) || p.value < 0
  const has = parts.filter((p) => !owed(p)).sort((a, b) => b.value - a.value)
  const owes = parts.filter(owed).map((p) => ({ ...p, value: Math.abs(p.value) })).sort((a, b) => b.value - a.value)
  return { has, owes, total: has.reduce((n, p) => n + p.value, 0) - owes.reduce((n, p) => n + p.value, 0) }
}

/** What a usual month costs: the median of everything that went out over the last six whole months. */
export function usualMonth(money: Money): number | null {
  const whole = money.months.filter((m) => money.covered(`${m.month}-01`) && !(monthOf(money.last) === m.month && Number(money.last.slice(8)) < 25)).slice(-6).map((m) => m.out).sort((a, b) => a - b)
  if (whole.length < 3) return null
  const mid = whole.length >> 1
  return whole.length % 2 ? whole[mid] : Math.round((whole[mid - 1] + whole[mid]) / 2)
}

export interface GoalProgress {
  goal: Goal
  has: number
  needs: number
  share: number
  /** Paise a month to get there in time, with no growth assumed. Null without a date, or when it is done. */
  monthly: number | null
  /** The months of spending it covers, for a cushion. */
  months: number | null
}

export function goalProgress(goal: Goal, money: Money, portfolio: Portfolio | null, own: OwnItem[], today: string): GoalProgress | null {
  const month = usualMonth(money)
  if (goal.unit === 'months' && !month) return null
  const needs = goal.unit === 'months' ? goal.target * month! : goal.target
  const has = goal.from.reduce((n, id) => {
    if (id === 'bank') return n + money.accounts.reduce((m, a) => m + (a.balance ?? 0), 0)
    if (id.startsWith('h:')) return n + (portfolio?.positions.find((p) => p.key === id.slice(2))?.value ?? 0)
    return n + (own.find((o) => o.id === id.slice(2) && o.kind !== 'loan')?.value ?? 0)
  }, 0)
  let left = 0
  if (goal.by) for (let m = monthOf(today); m < goal.by; m = addMonths(m, 1)) left++
  return { goal, has, needs, share: needs ? Math.max(0, Math.min(1, has / needs)) : 0, monthly: goal.by && has < needs ? Math.ceil((needs - has) / Math.max(1, left)) : null, months: goal.unit === 'months' ? Math.max(0, has / month!) : null }
}

/** Yearly growth to draw the range between. Not a forecast: a slow stretch and a good one. */
export const SLOW = 0.05
export const GOOD = 0.11

/** What `now` plus `monthly` could come to each year, at one steady rate. */
export function growing(now: number, monthly: number, years: number, rate: number): number[] {
  const r = (1 + rate) ** (1 / 12) - 1
  let value = now
  const out = [now]
  for (let m = 1; m <= years * 12; m++) {
    value = value * (1 + r) + monthly
    if (m % 12 === 0) out.push(Math.round(value))
  }
  return out
}
