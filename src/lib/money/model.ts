// Everything the money page says, worked out from the rows: months, days,
// categories, what repeats, trips, what is held. Pure; components only lay
// these out. Amounts are paise.

import { addDays, addMonths, monthOf, weekday } from './dates'
import type { MoneyState } from './money-state'
import { REGIONS, type RegionId } from './region'
import { CATEGORIES, categoryOf, payeeOf, type CategoryId, type Group, type Payee } from './payees'
import { typedKey } from './quick-add'
import { snapshots } from './portfolio'
import { buildTrips, type Travels } from './trips'
import type { Holding, Txn } from './types'

export interface Row extends Txn {
  payee: Payee
  category: CategoryId
  group: Group
}

/** The account of a payment the visitor added. */
export const TYPED = 'typed'

export interface CategoryTotal {
  id: CategoryId
  spent: number
  count: number
  /** The usual month: the median of the other months read. Null with fewer than two of them. */
  usual: number | null
  payees: { key: string; name: string; spent: number; count: number }[]
}

export interface Month {
  month: string
  in: number
  planned: number
  everyday: number
  /** planned + everyday. */
  out: number
  invested: number
  /** in − out. What was invested is part of it. */
  kept: number
  categories: CategoryTotal[]
}

export interface Repeat {
  key: string
  name: string
  /** The account it leaves. */
  account: string
  category: CategoryId
  /** The latest amount, positive. */
  amount: number
  /** Change from the one before it. */
  change: number
  next: string
  last: string
  times: number
}

export interface Facts {
  favourite: { name: string; count: number; spent: number } | null
  weekday: { day: number; share: number } | null
  quietDays: number
  lightest: { month: string; out: number } | null
}

export interface Money {
  rows: Row[]
  months: Month[]
  byDay: Map<string, Row[]>
  covered: (day: string) => boolean
  first: string
  last: string
  repeats: Repeat[]
  /** Trips, latest first, and countries lived in (trips.ts). */
  trips: Travels['trips']
  lived: string[]
  /** Every day a statement covers, in order. */
  days: string[]
  facts: Facts
  accounts: { id: string; /** A credit card: its balance is what is owed, below zero. */ card: boolean; balance: number | null; from: string; to: string; statements: number; adds: boolean; gaps: string[] }[]
  holdings: { asOf: string; total: number; items: Holding[]; history: { asOf: string; total: number }[] } | null
}

const DAY_MS = 86_400_000
const between = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS)

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b)
  const mid = v.length >> 1
  return v.length ? (v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2)) : 0
}

const TRANSFER = /UPI|IMPS|NEFT|RTGS|TPT|TRANSFER|TRF|\bFT\b|\bIB\b|\bMB\b/i
const REVERSED = /revers|refund|\brvsl?\b|\breturned\b/i
const OPEN: CategoryId[] = ['income', 'people', 'other']
/** How American banks word a payment to another bank, a card or a broker. */
const US_TRANSFER = /transfer|xfer|\bach\b|e-?pay|payment|pmt|zelle|withdrawal|deposit|web|ppd|moneyline/i
const SMALLEST_MOVE = 100_00
const SMALLEST_SALARY = 10_000_00

/** Added payments no statement shows yet. Once one does (the same amount within three days), the statement's own row counts. */
function typedRows(state: MoneyState, rows: Row[]): Row[] {
  const used = new Set<Row>()
  return [...state.typed].sort((a, b) => a.date.localeCompare(b.date)).flatMap((t): Row[] => {
    const shown = rows.filter((r) => r.amount === t.amount && !used.has(r) && Math.abs(between(r.date, t.date)) <= 3).sort((a, b) => Math.abs(between(a.date, t.date)) - Math.abs(between(b.date, t.date)))[0]
    if (shown) {
      used.add(shown)
      return []
    }
    return [{ id: t.id, account: TYPED, date: t.date, text: 'Added by you', amount: t.amount, balance: null, payee: { key: typedKey(t.name, t.amount), name: t.name, category: t.category }, category: t.category, group: categoryOf(t.category).group }]
  })
}

/**
 * A credit card's own list says what was bought with it, so paying its bill
 * from the bank is a move between two accounts and not spending a second time.
 * A bill with no list behind it stays what was spent.
 */
function settleCards(rows: Row[], cards: Set<string>, put: (r: Row, id: CategoryId) => void): void {
  if (!cards.size) return
  const received = rows.filter((r) => cards.has(r.account) && r.amount > 0 && r.category === 'moved')
  const used = new Set<Row>()
  for (const bill of rows.filter((r) => !cards.has(r.account) && r.amount < 0 && (r.category === 'card' || r.category === 'other'))) {
    const match = received.find((r) => !used.has(r) && r.amount === -bill.amount && Math.abs(between(r.date, bill.date)) <= 5)
    if (!match) continue
    used.add(match)
    put(bill, 'moved')
  }
}

function sortRows(state: MoneyState): Row[] {
  const { id: region, size } = REGIONS[state.region]
  const cards = new Set(state.accounts.filter((a) => a.card).map((a) => a.id))
  const rows: Row[] = state.txns.map((t) => {
    const payee = payeeOf(t.text, t.amount, region, cards.has(t.account))
    return { ...t, payee, category: payee.category, group: categoryOf(payee.category).group }
  })
  const put = (r: Row, id: CategoryId) => {
    r.category = id
    r.group = categoryOf(id).group
  }

  // Money sent back is the payment undone, not income: it takes the category of what it returns.
  for (const c of rows.filter((r) => r.amount > 0 && r.category === 'income' && REVERSED.test(r.text))) {
    const match = rows.filter((d) => d.account === c.account && d.amount === -c.amount && d.date <= c.date && between(d.date, c.date) <= 30).at(-1)
    if (match) put(c, match.category)
  }

  if (region === 'us') settleCards(rows, cards, put)
  const wire = region === 'us' ? US_TRANSFER : TRANSFER

  // The same amount leaving one account and reaching another within two days is a move between them.
  const out = rows.filter((r) => r.amount <= -size(SMALLEST_MOVE) && OPEN.includes(r.category) && wire.test(r.text))
  const used = new Set<Row>()
  for (const c of rows.filter((r) => r.amount >= size(SMALLEST_MOVE) && r.category === 'income' && !cards.has(r.account) && wire.test(r.text))) {
    const match = out
      .filter((d) => !used.has(d) && d.account !== c.account && d.amount === -c.amount && Math.abs(between(d.date, c.date)) <= 2)
      .sort((a, b) => Math.abs(between(a.date, c.date)) - Math.abs(between(b.date, c.date)))[0]
    if (!match) continue
    used.add(match)
    put(match, 'moved')
    put(c, 'moved')
  }

  // The same sender paying in every month is a salary, whether or not the bank says the word.
  if (!rows.some((r) => r.category === 'salary')) {
    const senders = new Map<string, Row[]>()
    for (const r of rows) if (r.category === 'income' && r.amount >= size(SMALLEST_SALARY)) senders.set(r.payee.key, [...(senders.get(r.payee.key) ?? []), r])
    const monthly = [...senders.values()].filter((list) => {
      const months = new Set(list.map((r) => monthOf(r.date))).size
      return months >= 3 && list.length <= months * 1.5
    })
    const best = monthly.sort((a, b) => median(b.map((r) => r.amount)) - median(a.map((r) => r.amount)))[0]
    best?.forEach((r) => put(r, 'salary'))
  }

  // The reader's own choice is last, so it always stands.
  for (const r of rows) {
    const own = state.categories[r.payee.key]
    if (own) put(r, own)
  }
  return rows
}

function buildMonths(rows: Row[], last: string): Month[] {
  const months = [...new Set(rows.map((r) => monthOf(r.date)))].sort()
  const spentIn = new Map<string, Map<CategoryId, Row[]>>()
  for (const r of rows) {
    const m = spentIn.get(monthOf(r.date)) ?? new Map<CategoryId, Row[]>()
    spentIn.set(monthOf(r.date), m.set(r.category, [...(m.get(r.category) ?? []), r]))
  }
  const total = (list: Row[] | undefined) => (list ?? []).reduce((n, r) => n + r.amount, 0)
  return months.map((month) => {
    const mine = spentIn.get(month)!
    const sum = (group: Group) => CATEGORIES.filter((c) => c.group === group).reduce((n, c) => n + total(mine.get(c.id)), 0)
    const [came, planned, everyday, invested] = [sum('in'), -sum('planned'), -sum('everyday'), -sum('invested')]
    const categories = CATEGORIES.filter((c) => (c.group === 'everyday' || c.group === 'planned') && mine.has(c.id))
      .map((c): CategoryTotal => {
        const list = mine.get(c.id)!
        const others = months.filter((m) => m !== month && m <= monthOf(last)).map((m) => -total(spentIn.get(m)?.get(c.id)))
        const payees = new Map<string, { key: string; name: string; spent: number; count: number }>()
        for (const r of list) {
          const p = payees.get(r.payee.key) ?? { key: r.payee.key, name: r.payee.name, spent: 0, count: 0 }
          payees.set(r.payee.key, { ...p, spent: p.spent - r.amount, count: p.count + 1 })
        }
        return { id: c.id, spent: -total(list), count: list.length, usual: others.length >= 2 ? median(others) : null, payees: [...payees.values()].sort((a, b) => b.spent - a.spent) }
      })
      .filter((c) => c.spent !== 0)
      .sort((a, b) => b.spent - a.spent)
    return { month, in: came, planned, everyday, out: planned + everyday, invested, kept: came - planned - everyday, categories }
  })
}

function buildRepeats(rows: Row[], last: string): Repeat[] {
  const payees = new Map<string, Row[]>()
  for (const r of rows) if (r.amount < 0 && r.account !== TYPED && r.group !== 'moved' && r.category !== 'cash') payees.set(r.payee.key, [...(payees.get(r.payee.key) ?? []), r])
  const repeats: Repeat[] = []
  for (const [key, all] of payees) {
    if (all.length < 3) continue
    // Once a month, a few days either way, for about the same amount.
    const gaps = all.slice(1).map((r, i) => between(all[i].date, r.date))
    if (!gaps.every((g) => g >= 24 && g <= 38)) continue
    const amounts = all.map((r) => -r.amount)
    // A subscription may go up a little; a phone or card bill may swing.
    const steady = all[0].category === 'bills' || all[0].category === 'card' ? 4 : 1.5
    if (amounts.slice(1).some((a, i) => Math.max(a, amounts[i]) > steady * Math.min(a, amounts[i]))) continue
    const end = all.at(-1)!
    if (between(end.date, last) > 45) continue
    const [y, m] = addMonths(monthOf(end.date), 1).split('-').map(Number)
    const day = Math.min(Number(end.date.slice(8)), new Date(Date.UTC(y, m, 0)).getUTCDate())
    repeats.push({ key, name: end.payee.name, account: end.account, category: end.category, amount: amounts.at(-1)!, change: amounts.at(-1)! - amounts.at(-2)!, last: end.date, next: `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`, times: all.length })
  }
  return repeats.sort((a, b) => a.next.localeCompare(b.next) || b.amount - a.amount)
}

function buildFacts(rows: Row[], months: Month[], byDay: Map<string, Row[]>, days: string[]): Facts {
  const everyday = rows.filter((r) => r.group === 'everyday' && r.amount < 0)
  const visits = new Map<string, { name: string; count: number; spent: number }>()
  for (const r of everyday) {
    if (r.category === 'people' || r.category === 'cash') continue
    const v = visits.get(r.payee.key) ?? { name: r.payee.name, count: 0, spent: 0 }
    visits.set(r.payee.key, { ...v, count: v.count + 1, spent: v.spent - r.amount })
  }
  const favourite = [...visits.values()].sort((a, b) => b.count - a.count)[0]
  const week = Array.from({ length: 7 }, () => 0)
  for (const r of everyday) week[weekday(r.date)] -= r.amount
  const all = week.reduce((a, b) => a + b, 0)
  const top = week.indexOf(Math.max(...week))
  // The first and last months may be cut short, so they do not compete.
  const full = months.slice(1, -1).filter((m) => m.out > 0)
  const lightest = full.length >= 2 ? full.reduce((a, b) => (b.out < a.out ? b : a)) : null
  return {
    favourite: favourite && favourite.count >= 3 ? favourite : null,
    weekday: all > 0 && everyday.length >= 20 ? { day: top, share: week[top] / all } : null,
    quietDays: days.filter((d) => !(byDay.get(d) ?? []).some((r) => r.amount < 0 && r.group !== 'moved' && r.group !== 'invested')).length,
    lightest: lightest ? { month: lightest.month, out: lightest.out } : null,
  }
}

export function buildMoney(state: MoneyState): Money {
  const fromBank = sortRows(state)
  const rows = [...fromBank, ...typedRows(state, fromBank)].sort((a, b) => a.date.localeCompare(b.date))
  const byDay = new Map<string, Row[]>()
  for (const r of rows) byDay.set(r.date, [...(byDay.get(r.date) ?? []), r])
  const first = state.statements.map((s) => s.from).sort()[0] ?? rows[0]?.date ?? ''
  const last = state.statements.map((s) => s.to).sort().at(-1) ?? rows.at(-1)?.date ?? ''
  const read = new Set<string>()
  for (const s of state.statements) for (let d = s.from; d <= s.to; d = addDays(d, 1)) read.add(d)
  const days = [...read].sort()
  const months = buildMonths(rows, last)

  const accounts = state.accounts.map((a) => {
    const own = state.statements.filter((s) => s.account === a.id)
    const from = own.map((s) => s.from).sort()[0] ?? ''
    const to = own.map((s) => s.to).sort().at(-1) ?? ''
    const gaps: string[] = []
    for (let m = monthOf(from); from && m <= monthOf(to); m = addMonths(m, 1)) if (!own.some((s) => monthOf(s.from) <= m && monthOf(s.to) >= m)) gaps.push(m)
    return { id: a.id, card: a.card === true, balance: rows.filter((r) => r.account === a.id && r.balance !== null).at(-1)?.balance ?? null, from, to, statements: own.length, adds: own.every((s) => s.adds), gaps }
  })

  const us = state.region === 'us'
  // The same fund can be in a demat statement and a fund statement: the later one counts.
  const held = new Map<string, { asOf: string; item: Holding }>()
  const newest = [...new Map(state.holdings.map((h) => [`${h.source}${h.place ?? ''}`, h])).values()]
  for (const h of newest) for (const item of h.items) {
    const had = held.get(item.isin)
    // Two American brokers each list their own: the same fund at both is held twice.
    if (us && had) held.set(item.isin, { asOf: h.asOf, item: { ...had.item, units: had.item.units + item.units, value: had.item.value + item.value } })
    else if ((held.get(item.isin)?.asOf ?? '') < h.asOf) held.set(item.isin, { asOf: h.asOf, item })
  }
  const items = [...held.values()].map((h) => h.item).sort((a, b) => b.value - a.value)

  // Totals over time come from one place: two would count the same fund twice.
  const places = us ? [] : [...new Set(state.worth.map((w) => w.source))]
  const history = places.map((p) => state.worth.filter((w) => w.source === p)).reduce((a, b) => (b.length > a.length ? b : a), []).map(({ asOf, total }) => ({ asOf, total }))
  if (us) history.push(...snapshots(state).map((s) => ({ asOf: s.asOf, total: s.items.reduce((n, i) => n + i.value, 0) })))

  const repeats = buildRepeats(rows, last)

  return {
    rows,
    months,
    byDay,
    days,
    covered: (day) => read.has(day),
    first,
    last,
    repeats,
    ...buildTrips(rows, state.travel, { months: months.length, covered: (day) => read.has(day), regular: new Set(repeats.map((r) => r.key)), region: state.region }),
    facts: buildFacts(rows, months, byDay, days),
    accounts,
    holdings: items.length ? { asOf: state.holdings.map((h) => h.asOf).sort().at(-1)!, total: items.reduce((n, i) => n + i.value, 0), items, history } : null,
  }
}

/** A month whose statements stop before its last week, or that only has payments added by hand: its figures are still filling up. */
export const isPartMonth = (money: Money, month: string): boolean => month > monthOf(money.last) || (monthOf(money.last) === month && Number(money.last.slice(8)) < 25)

/** The month to open on: the latest one that is whole, when there is one. */
export function monthToShow(money: Money): Month | undefined {
  const { months } = money
  return months.length > 1 && isPartMonth(money, months.at(-1)!.month) ? months.at(-2) : months.at(-1)
}

// ---------------------------------------------------------------------------
// The everyday limit and its calendar
// ---------------------------------------------------------------------------

export const limitStep = (region: RegionId): number => REGIONS[region].size(100_00)

export function everydayOn(money: Money, day: string): number {
  return Math.max(0, -(money.byDay.get(day) ?? []).filter((r) => r.group === 'everyday').reduce((n, r) => n + r.amount, 0))
}

/** A first limit: one the reader already keeps on about seven days in ten. */
export function suggestLimit(money: Money, region: RegionId = 'in'): number {
  const step = limitStep(region)
  const spent: number[] = []
  for (let d = money.first; d && d <= money.last; d = addDays(d, 1)) if (money.covered(d)) spent.push(everydayOn(money, d))
  spent.sort((a, b) => a - b)
  const at = spent[Math.floor(spent.length * 0.7)] ?? 0
  return Math.max(step, Math.ceil(at / step) * step)
}

/** nothing: no everyday spending. well: half the limit or less. under: within it. over: past it. unread: no statement. */
export type DayState = 'nothing' | 'well' | 'under' | 'over' | 'unread'

export interface CalendarDay {
  day: string
  state: DayState
  spent: number
}

export interface Calendar {
  /** Whole weeks, Monday first; null before the first or after the last day. */
  weeks: (CalendarDay | null)[][]
  now: number
  best: number
  keptDays: number
  readDays: number
}

export function buildCalendar(money: Money, limit: number, weeks = 52): Calendar {
  const lastWeek = addDays(money.last, -weekday(money.last))
  const start = addDays(lastWeek, -7 * (weeks - 1))
  let [now, best, keptDays, readDays] = [0, 0, 0, 0]
  const grid = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d): CalendarDay | null => {
      const day = addDays(start, w * 7 + d)
      if (day > money.last) return null
      if (!money.covered(day)) return { day, state: 'unread', spent: 0 }
      const spent = everydayOn(money, day)
      const state: DayState = spent === 0 ? 'nothing' : spent > limit ? 'over' : spent <= limit / 2 ? 'well' : 'under'
      readDays++
      if (state === 'over') now = 0
      else {
        now++
        keptDays++
      }
      best = Math.max(best, now)
      return { day, state, spent }
    }),
  )
  return { weeks: grid, now, best, keptDays, readDays }
}
