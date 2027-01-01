// What the visitor's statements already know, as starting figures for the
// calculators and the cards page. Pure; paise. Null where nothing says.

import { buildMoney, type Month } from '../model'
import { isEmptyMoney, type MoneyState } from '../money-state'
import { usualMonth, type OwnKind } from '../own'
import { REGIONS } from '../region'
import { buildPortfolio } from '../portfolio'

export interface OwnFigures {
  /** What a usual month puts into investments. */
  invests: number | null
  /** Share funds and mixed funds held now. */
  funds: number | null
  /** The holdings those are, as goals name them. */
  fundIds: string[]
  /** Everything in the portfolio, of any kind, and what goals name it by. */
  portfolio: number | null
  portfolioIds: string[]
  /** A usual month's pay. */
  pay: number | null
  /** A usual month's card bills, or everyday spending when no bill shows. */
  spends: { amount: number; from: 'card' | 'everyday' } | null
  /** Groceries in a usual month, when they are part of `spends`. */
  groceries: number | null
  /** Still owed on a loan named as one for a home. */
  homeLoan: number | null
  /** What a usual month costs, everything that went out. */
  month: number | null
  /** What was typed in on the net worth page, by kind. */
  typed: Partial<Record<OwnKind, number>>
  typedIds: Partial<Record<OwnKind, string[]>>
}

const step = (n: number, size: number): number => Math.round(n / size) * size

/** The middle month, to the nearest Rs 500 or $25; null with fewer than three to go by. */
function usualTo(size: number, months: number[]): number | null {
  const v = months.filter((n) => n > 0).sort((a, b) => a - b)
  return v.length < 3 ? null : step(v[v.length >> 1], size) || null
}

export function ownFigures(state: MoneyState): OwnFigures | null {
  if (isEmptyMoney(state)) return null
  const usual = (list: number[]) => usualTo(REGIONS[state.region].size(500_00), list)
  const money = buildMoney(state)
  const portfolio = buildPortfolio(state)
  const months = money.months.slice(-12)
  const inCategory = (m: Month, id: string) => m.categories.find((c) => c.id === id)?.spent ?? 0
  const held = portfolio?.positions.filter((p) => p.asset === 'equity' || p.asset === 'mixed') ?? []
  const pay = new Map<string, number>()
  for (const r of money.rows) if (r.category === 'salary') pay.set(r.date.slice(0, 7), (pay.get(r.date.slice(0, 7)) ?? 0) + r.amount)
  const card = usual(months.map((m) => inCategory(m, 'card')))
  const everyday = usual(months.map((m) => m.everyday))
  const typed: OwnFigures['typed'] = {}
  const typedIds: OwnFigures['typedIds'] = {}
  for (const o of state.own) {
    typed[o.kind] = (typed[o.kind] ?? 0) + o.value
    typedIds[o.kind] = [...(typedIds[o.kind] ?? []), `o:${o.id}`]
  }
  return {
    invests: usual(portfolio?.points.slice(-12).map((p) => p.added) ?? []) ?? usual(months.map((m) => m.invested)),
    funds: held.length ? held.reduce((n, p) => n + p.value, 0) : null,
    fundIds: held.map((p) => `h:${p.key}`),
    portfolio: portfolio?.total || null,
    portfolioIds: portfolio?.positions.map((p) => `h:${p.key}`) ?? [],
    pay: usual([...pay.values()].slice(-12)),
    spends: card ? { amount: card, from: 'card' } : everyday ? { amount: everyday, from: 'everyday' } : null,
    groceries: card ? null : usual(months.map((m) => inCategory(m, 'groceries'))),
    homeLoan: state.own.filter((o) => (o.kind === 'mortgage' || (o.kind === 'loan' && /home|house|housing|flat|apartment/i.test(o.name)))).reduce((n, o) => n + o.value, 0) || null,
    month: money.months.length ? usualMonth(money) : null,
    typed,
    typedIds,
  }
}
