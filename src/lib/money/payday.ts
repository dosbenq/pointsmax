// The bank statements and the holdings statements, side by side: what came in,
// where it went, what the invested part bought, and how the market's month
// compares with a day's pay. Pure; amounts are paise.

import { categoryName, categoryOf, type CategoryId } from './payees'
import { isPartMonth, type Money } from './model'
import type { AssetId, Portfolio } from './portfolio'
import { shortName } from './names'
import type { RegionId } from './region'

export interface PaydayMonth {
  month: string
  /** What the bank says came in, and the part that is salary. */
  in: number
  pay: number
  /** What the market did to the holdings; null where no two statements lie either side of the month. */
  grew: number | null
}

export interface Payday {
  months: PaydayMonth[]
  /** A usual month's pay, and the thirtieth of it. */
  pay: number
  day: number
  /** What the market added over the months both cover, as days of pay. */
  days: number
  /** The months both cover. */
  both: number
}

/** Pay and the market, month by month, for the months the bank statements cover. Null without both, or with too few months in common. */
export function payday(money: Money, p: Portfolio | null): Payday | null {
  if (!p || p.points.length < 2) return null
  const salary = new Map<string, number>()
  for (const r of money.rows) if (r.category === 'salary') salary.set(r.date.slice(0, 7), (salary.get(r.date.slice(0, 7)) ?? 0) + r.amount)
  const months = money.months.filter((m) => !isPartMonth(money, m.month)).map((m): PaydayMonth => {
    const i = p.points.findIndex((x) => x.month === m.month)
    // Only when the statement before is the month before: a longer gap would count other months' growth here.
    const next = i > 0 && monthsApart(p.points[i - 1].month, m.month) === 1
    return { month: m.month, in: m.in, pay: salary.get(m.month) ?? 0, grew: next ? p.points[i].grew : null }
  })
  const pays = months.map((m) => m.pay).filter((v) => v > 0).sort((a, b) => a - b)
  const both = months.filter((m) => m.grew !== null)
  if (!pays.length || both.length < 3) return null
  const pay = pays[pays.length >> 1]
  const day = pay / 30
  return { months, pay, day, both: both.length, days: both.reduce((n, m) => n + m.grew!, 0) / day }
}

const monthsApart = (a: string, b: string): number => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5))

export interface Stream {
  id: string
  name: string
  amount: number
  kind: 'in' | 'spent' | 'kept' | 'invested'
}

export interface Bought {
  key: string
  short: string
  asset: AssetId
  paid: number
  /** What it is worth at the latest statement. */
  now: number
}

export interface Flow {
  in: Stream[]
  out: Stream[]
  /** What the holdings statements say was bought in those months, the largest first. */
  bought: Bought[]
}

const MOST = 6

/** Where the money of these months came from and went, and what the invested part bought. */
export function flowOf(money: Money, p: Portfolio | null, months: string[], region: RegionId = 'in'): Flow {
  const mine = money.months.filter((m) => months.includes(m.month))
  const sum = (f: (m: Money['months'][number]) => number) => mine.reduce((n, m) => n + f(m), 0)
  const salary = money.rows.filter((r) => r.category === 'salary' && months.includes(r.date.slice(0, 7))).reduce((n, r) => n + r.amount, 0)
  const [all, invested] = [sum((m) => m.in), Math.max(0, sum((m) => m.invested))]
  const spent = new Map<CategoryId, number>()
  for (const m of mine) for (const c of m.categories) if (c.id !== 'other' && ['planned', 'everyday'].includes(categoryOf(c.id).group)) spent.set(c.id, (spent.get(c.id) ?? 0) + c.spent)
  const list = [...spent].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const top = list.slice(0, list.length > MOST + 1 ? MOST : MOST + 1)
  const unsorted = sum((m) => m.categories.find((c) => c.id === 'other')?.spent ?? 0)
  const rest = unsorted + list.slice(top.length).reduce((n, [, v]) => n + v, 0)
  const out: Stream[] = [
    ...(invested ? [{ id: 'invested', name: 'Invested', amount: invested, kind: 'invested' as const }] : []),
    ...top.map(([id, amount]) => ({ id, name: categoryName(id, region), amount, kind: 'spent' as const })),
    ...(rest > 0 ? [{ id: 'rest', name: 'Everything else', amount: rest, kind: 'spent' as const }] : []),
  ]
  const left = all - out.reduce((n, s) => n + s.amount, 0)
  if (left > 0) out.splice(invested ? 1 : 0, 0, { id: 'kept', name: 'Left in the bank', amount: left, kind: 'kept' })
  const into: Stream[] = [
    ...(salary ? [{ id: 'salary', name: 'Salary', amount: salary, kind: 'in' as const }] : []),
    ...(all - salary > 0 ? [{ id: 'other', name: salary ? 'Other money in' : 'Money in', amount: all - salary, kind: 'in' as const }] : []),
    ...(left < 0 ? [{ id: 'before', name: 'From before', amount: -left, kind: 'in' as const }] : []),
  ]
  const bought = new Map<string, Bought>()
  p?.points.forEach((point, i) => {
    if (!i || !months.includes(point.month)) return
    for (const m of point.moves) {
      if (m.added <= 0) continue
      const x = [...p.positions, ...p.sold].find((o) => o.key === m.key)!
      const then = x.points.find((o) => o.asOf === point.asOf)?.price
      const today = x.points.findLast((o) => o.price > 0)?.price
      const had = bought.get(m.key) ?? { key: m.key, short: shortName(m.name), asset: m.asset, paid: 0, now: 0 }
      bought.set(m.key, { ...had, paid: had.paid + m.added, now: had.now + (then && today ? Math.round((m.added * today) / then) : m.added) })
    }
  })
  return { in: into, out, bought: [...bought.values()].sort((a, b) => b.paid - a.paid) }
}
