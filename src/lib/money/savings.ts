// Putting money to work, month by month: what was invested, what it is worth
// today, and what is about to leave the bank. Pure; amounts are paise.

import { addDays, addMonths, monthOf, weekday } from './dates'
import type { Money, Repeat } from './model'
import type { OwnItem } from './own'
import type { CategoryId } from './payees'
import type { RegionId } from './region'
import type { Portfolio } from './portfolio'

export interface Bought {
  key: string
  name: string
  amount: number
  /** What those units are worth at the latest statement. */
  now: number
}

export interface InvestedMonth {
  month: string
  /** Null: neither a holdings statement nor a bank statement covers it. */
  put: number | null
  bought: Bought[]
}

export interface Invested {
  /** One row a year, the latest last; null outside the months known. */
  years: { year: string; months: (InvestedMonth | null)[] }[]
  /** Months with money put in, of the last twelve known. */
  recent: { did: number; of: number }
  latest: string
}

/** What was bought in each month: from the holdings statements, and from the bank for months they do not cover. */
export function investedMonths(portfolio: Portfolio | null, money: Money): Invested | null {
  const months = new Map<string, InvestedMonth>()
  for (const m of money.months) if (m.month <= monthOf(money.last)) months.set(m.month, { month: m.month, put: Math.max(0, m.invested), bought: [] })
  const positions = new Map([...(portfolio?.positions ?? []), ...(portfolio?.sold ?? [])].map((p) => [p.key, p]))
  portfolio?.points.forEach((point, i) => {
    // The first statement says what was held, not what was bought that month.
    if (!i) return
    const bought = point.moves.filter((m) => m.added > 0).map((m): Bought => {
      const line = positions.get(m.key)?.points ?? []
      const then = line.find((x) => x.asOf === point.asOf)?.price
      const today = line.findLast((x) => x.price > 0)?.price
      return { key: m.key, name: m.name, amount: m.added, now: then && today ? Math.round((m.added * today) / then) : m.added }
    })
    // With months missing before it, which of them the buying fell in is not known: it counts in the month that shows it.
    months.set(point.month, { month: point.month, put: bought.reduce((n, b) => n + b.amount, 0), bought: bought.sort((a, b) => b.amount - a.amount) })
  })
  const known = [...months.keys()].sort()
  if (!known.length) return null
  const [first, last] = [known[0], known.at(-1)!]
  const years: Invested['years'] = []
  for (let y = Number(first.slice(0, 4)); y <= Number(last.slice(0, 4)); y++) {
    years.push({
      year: String(y),
      months: Array.from({ length: 12 }, (_, i) => {
        const month = `${y}-${String(i + 1).padStart(2, '0')}`
        return month < first || month > last ? null : (months.get(month) ?? { month, put: null, bought: [] })
      }),
    })
  }
  const from = addMonths(last, -11)
  const recent = known.filter((m) => m >= from)
  return { years, recent: { did: recent.filter((m) => (months.get(m)!.put ?? 0) > 0).length, of: recent.length }, latest: last }
}

/** Advance tax falls due on these days every year (Income-tax Act 2025, section 408). */
const ADVANCE_TAX: [string, string][] = [['06-15', 'first'], ['09-15', 'second'], ['12-15', 'third'], ['03-15', 'last']]

/** When Americans pay federal tax on income nothing is withheld from, and when the year's return is due (irs.gov). */
const US_TAX: [string, string][] = [['01-15', 'Estimated tax, fourth quarter, if you pay it'], ['04-15', 'Federal tax return due'], ['06-15', 'Estimated tax, second quarter, if you pay it'], ['09-15', 'Estimated tax, third quarter, if you pay it']]
/** A due day on a weekend or a holiday in Washington moves to the next working day: Martin Luther King Day in January, Emancipation Day (16 April) in April. */
const workday = (day: string): string => {
  const d = weekday(day)
  const late = d > 4 ? 7 - d : 0
  if (day.slice(5) === '01-15') return addDays(day, d === 0 || d > 4 ? late + 1 : 0)
  if (day.slice(5) === '04-15') return addDays(day, d === 4 || d === 5 ? 7 - d + (d === 5 ? 1 : 0) : d === 6 ? 2 : 0)
  return addDays(day, late)
}

export interface Coming {
  on: string
  name: string
  /** Paise; null when only the date is known. */
  amount: number | null
  kind: 'invest' | 'bill' | 'tax' | 'matures'
  /** What kind of payment it is, when it is one that repeats. */
  category?: CategoryId
}

/** The next six weeks after `today`: what goes out by itself, a deposit that ends, and the next tax date. */
export function comingUp(repeats: Repeat[], own: OwnItem[], today: string, region: RegionId = 'in'): Coming[] {
  const until = addDays(today, 42)
  const next = (day: string): string => {
    let on = day
    while (on < today) {
      const month = addMonths(monthOf(on), 1)
      const end = Number(addDays(`${addMonths(month, 1)}-01`, -1).slice(8))
      on = `${month}-${String(Math.min(Number(day.slice(8)), end)).padStart(2, '0')}`
    }
    return on
  }
  const year = Number(today.slice(0, 4))
  const tax = [year, year + 1].flatMap((y) => region === 'us' ? US_TAX.map(([d, name]): Coming => ({ on: workday(`${y}-${d}`), name, amount: null, kind: 'tax' })) : ADVANCE_TAX.map(([d, nth]): Coming => ({ on: `${y}-${d}`, name: `Advance tax, ${nth} part, if you pay it`, amount: null, kind: 'tax' })))
  return [
    ...repeats.map((r): Coming => ({ on: next(r.next), name: r.name, amount: r.amount, kind: r.category === 'invested' ? 'invest' : 'bill', category: r.category })),
    ...own.filter((o) => o.matures).map((o): Coming => ({ on: o.matures!, name: `${o.name} matures`, amount: o.value, kind: 'matures' })),
    ...tax,
  ]
    .filter((c) => c.on >= today && c.on <= until)
    .sort((a, b) => a.on.localeCompare(b.on) || (b.amount ?? 0) - (a.amount ?? 0))
}

export interface Short {
  account: string
  balance: number
  due: number
  by: string
}

/** An account whose last known balance does not cover what leaves it by itself in the four weeks after. */
export function shortAccounts(money: Money): Short[] {
  return money.accounts.flatMap((a) => {
    if (a.balance === null || a.card) return []
    const due = money.repeats.filter((r) => r.account === a.id && r.next > a.to && r.next <= addDays(a.to, 28))
    // Money that reliably arrives each month counts, or an account fed by a standing transfer would always look short.
    const arrives = money.rows.filter((r) => r.account === a.id && r.amount > 0 && monthOf(r.date) === monthOf(a.to)).reduce((n, r) => n + r.amount, 0)
    const total = due.reduce((n, r) => n + r.amount, 0)
    return total > a.balance + arrives ? [{ account: a.id, balance: a.balance, due: total, by: due.map((r) => r.next).sort().at(-1)! }] : []
  })
}

export interface Payout {
  key: string
  name: string
  amount: number
  times: number
}

/** Interest and dividends the bank statements show, over the last twelve months read. */
export function payouts(money: Money): { total: number; from: string; to: string; list: Payout[] } | null {
  if (!money.last) return null
  const start = `${addMonths(monthOf(money.last), -11)}-01`
  const from = start > money.first ? start : money.first
  const list = new Map<string, Payout>()
  for (const r of money.rows) {
    if (r.category !== 'interest' || r.date < from) continue
    const p = list.get(r.payee.key) ?? { key: r.payee.key, name: r.payee.name, amount: 0, times: 0 }
    list.set(r.payee.key, { ...p, amount: p.amount + r.amount, times: p.times + 1 })
  }
  const all = [...list.values()].filter((p) => p.amount > 0).sort((a, b) => b.amount - a.amount)
  return all.length ? { total: all.reduce((n, p) => n + p.amount, 0), from, to: money.last, list: all } : null
}
