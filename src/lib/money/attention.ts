// What is worth a look today, most useful first: things only the visitor can
// settle, and things that changed. Each has an id, so it can be put away. Pure.

import { addDays, addMonths, monthOf } from './dates'
import type { Money, Row } from './model'
import type { MoneyState } from './money-state'
import { REGIONS } from './region'
import type { OwnItem } from './own'
import type { Account } from './types'

export type Matter =
  | { id: string; kind: 'salary'; row: Row }
  /** Payments whose kind the bank's words do not say. */
  | { id: string; kind: 'sort'; payee: { key: string; name: string; spent: number; count: number; last: Row }; more: number }
  | { id: string; kind: 'gap'; account: Account; months: string[] }
  | { id: string; kind: 'old'; to: string }
  | { id: string; kind: 'dearer'; name: string; amount: number; change: number }
  | { id: string; kind: 'stale'; item: OwnItem }

const SMALLEST = 300_00

export function matters(state: MoneyState, money: Money, today: string): Matter[] {
  const put = new Set(state.done)
  const out: Matter[] = []

  if (state.statements.length) {
    // The month before this one should be in the inbox a week into this one.
    const due = addMonths(monthOf(addDays(today, -7)), -1)
    if (monthOf(money.last) < due) out.push({ id: `old:${due}`, kind: 'old', to: money.last })
  }
  for (const a of money.accounts) {
    const account = state.accounts.find((x) => x.id === a.id)!
    if (a.gaps.length) out.push({ id: `gap:${a.id}:${a.gaps.join()}`, kind: 'gap', account, months: a.gaps })
  }

  const salary = money.rows.findLast((r) => r.category === 'salary' && r.account !== 'typed')
  if (salary && !state.categories[salary.payee.key]) out.push({ id: `salary:${salary.payee.key}`, kind: 'salary', row: salary })

  // Biggest first, from the last six months: older ones no longer change a decision.
  const from = addMonths(monthOf(money.last || today), -5)
  const unsorted = new Map<string, { key: string; name: string; spent: number; count: number; last: Row }>()
  for (const r of money.rows) {
    if (r.category !== 'other' || r.amount >= 0 || r.account === 'typed' || monthOf(r.date) < from || state.categories[r.payee.key] || put.has(`sort:${r.payee.key}`)) continue
    const p = unsorted.get(r.payee.key) ?? { key: r.payee.key, name: r.payee.name, spent: 0, count: 0, last: r }
    unsorted.set(r.payee.key, { ...p, spent: p.spent - r.amount, count: p.count + 1, last: r })
  }
  const sort = [...unsorted.values()].filter((p) => p.spent >= REGIONS[state.region].size(SMALLEST)).sort((a, b) => b.spent - a.spent)
  if (sort.length) out.push({ id: `sort:${sort[0].key}`, kind: 'sort', payee: sort[0], more: sort.length - 1 })

  for (const r of money.repeats) if (r.category === 'subscriptions' && r.change > 0) out.push({ id: `dearer:${r.key}:${r.amount}`, kind: 'dearer', name: r.name, amount: r.amount, change: r.change })
  const stale = state.own.filter((o) => o.on < addDays(today, -120)).sort((a, b) => a.on.localeCompare(b.on))[0]
  if (stale) out.push({ id: `stale:${stale.id}:${stale.on}`, kind: 'stale', item: stale })
  return out.filter((m) => !put.has(m.id))
}

/** What the page still lacks to show the whole picture. */
export interface Step {
  id: 'bank' | 'portfolio' | 'own' | 'goal'
  done: boolean
}
export const setUpSteps = (state: MoneyState): Step[] => [
  { id: 'bank', done: state.statements.length > 0 },
  { id: 'portfolio', done: state.holdings.length > 0 },
  { id: 'own', done: state.own.length > 0 },
  { id: 'goal', done: state.goals.length > 0 },
]

