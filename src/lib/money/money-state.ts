// What the money page keeps in this browser, as plain data: the rows read from
// statements, what is held, and the visitor's own choices. No passwords, no
// full account numbers, no mailbox access. Pure: no React, no window.

import { isCategory, type CategoryId } from './payees'
import type { MonthPlan } from './month-plan'
import { isRegion, REGIONS, type RegionId } from './region'
import { ASSETS, type AssetId } from './portfolio'
import type { Typed } from './quick-add'
import { isOwnKind, type Goal, type OwnItem } from './own'
import { sourceOf } from './sources'
import type { Trade } from './trades'
import { NO_TRAVEL, type OwnTrip, type Travel } from './trips'
import type { Account, HoldingsInfo, ReadStatement, StatementInfo, Txn, Worth } from './types'

export const MONEY_STORAGE_KEY = REGIONS.in.storageKey

export interface MoneyState {
  v: 2
  /** Whose banks, currency and rules this is about. Older saves do not say: they are Indian. */
  region: RegionId
  accounts: Account[]
  statements: StatementInfo[]
  txns: Txn[]
  /** Every holdings statement in full, oldest first: what was held, month by month. */
  holdings: HoldingsInfo[]
  /** What every such statement came to, oldest first. */
  worth: Worth[]
  /** Email attachments already read, so the next look only fetches new ones. */
  seen: string[]
  /** Every depository statement the last look in each mailbox found, read or not. */
  depository: string[]
  /** An older version kept only totals for past months, so depository statements are to be read once more. */
  reread: boolean
  /** The visitor's own category for a payee, by payee key. */
  categories: Record<string, CategoryId>
  /** Everyday limit in paise; null until the visitor sets one. */
  limit: number | null
  /** The mix the visitor is aiming for, in whole percent by kind of holding. */
  targets: Partial<Record<AssetId, number>>
  /** Purchases and sales, from fund houses' detailed statements and brokers' files. */
  trades: Trade[]
  /** Typed in: what no statement covers. */
  own: OwnItem[]
  goals: Goal[]
  /** What a month is meant to do; null: go by the usual one. */
  plan: MonthPlan | null
  /** A month's limit for a category of everyday spending, in paise. */
  caps: Partial<Record<CategoryId, number>>
  /** Payments added by hand, or from a bank's message, until a statement shows them. */
  typed: Typed[]
  /** Things "Worth a look" was told to put away. */
  done: string[]
  /** Trips and countries: what the visitor added, and what they corrected. */
  travel: Travel
}

export const EMPTY_MONEY: MoneyState = { v: 2, region: 'in', accounts: [], statements: [], txns: [], holdings: [], worth: [], seen: [], depository: [], reread: false, categories: {}, limit: null, targets: {}, trades: [], own: [], goals: [], plan: null, caps: {}, typed: [], done: [], travel: NO_TRAVEL }

const EMPTY_US: MoneyState = { ...EMPTY_MONEY, region: 'us' }
export const emptyMoney = (region: RegionId): MoneyState => (region === 'us' ? EMPTY_US : EMPTY_MONEY)

const DAY = /^\d{4}-\d{2}-\d{2}$/
const isText = (x: unknown): x is string => typeof x === 'string'
const isWhole = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x)
const record = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})
const list = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.map(record) : [])

const worthOf = (h: HoldingsInfo): Worth => ({ source: h.source, ...(h.place ? { place: h.place } : {}), asOf: h.asOf, total: h.items.reduce((n, i) => n + i.value, 0) })

/** One total per place and day, oldest first. */
const mergeWorth = (all: Worth[]): Worth[] => [...new Map(all.map((w) => [`${w.source}${w.place ?? ''} ${w.asOf}`, w])).values()].sort((a, b) => a.asOf.localeCompare(b.asOf))

/** One full list per place and day, oldest first. */
const mergeHoldings = (all: HoldingsInfo[]): HoldingsInfo[] => [...new Map(all.map((h) => [`${h.source}${h.place ?? ''} ${h.asOf}`, h])).values()].sort((a, b) => a.asOf.localeCompare(b.asOf))

function planOf(x: unknown): MonthPlan | null {
  const { income, bills, invest, everyday } = record(x)
  const all = [income, bills, invest, everyday]
  return all.every((n): n is number => isWhole(n) && n >= 0) && all.some((n) => n) ? { income: all[0], bills: all[1], invest: all[2], everyday: all[3] } : null
}

/** Turns anything (an older save, a hand edit) into a valid state. Never throws. */
export function sanitizeMoney(raw: unknown): MoneyState {
  const r = record(raw)
  const accounts = list(r.accounts).filter((a) => isText(a.id) && isText(a.source) && isText(a.last4)) as unknown as Account[]
  const known = new Set(accounts.map((a) => a.id))
  const own = (x: Record<string, unknown>) => isText(x.account) && known.has(x.account)
  const holdings = list(r.holdings)
    .filter((h) => isText(h.source) && isText(h.asOf) && DAY.test(h.asOf))
    .map((h): HoldingsInfo => ({ source: sourceOf(h.source as HoldingsInfo['source']).id, ...(isText(h.place) ? { place: h.place } : {}), asOf: h.asOf as string, items: list(h.items).filter((i) => isText(i.isin) && isText(i.name) && isWhole(i.value) && typeof i.units === 'number') as unknown as HoldingsInfo['items'], printed: isWhole(h.printed) ? h.printed : null }))
  const worth = list(r.worth)
    .filter((w) => isText(w.source) && isText(w.asOf) && DAY.test(w.asOf) && isWhole(w.total))
    .map((w): Worth => ({ source: sourceOf(w.source as Worth['source']).id, ...(isText(w.place) ? { place: w.place } : {}), asOf: w.asOf as string, total: w.total as number }))
  const ids = (x: unknown) => (Array.isArray(x) ? x.filter(isText).slice(-2000) : [])
  const travel = record(r.travel)
  const codes = (x: unknown) => [...new Set(ids(x).filter((c) => /^\d{3}$/.test(c)))]
  const merged = mergeWorth([...holdings.map(worthOf), ...worth])
  return {
    v: 2,
    region: isRegion(r.region) ? r.region : 'in',
    accounts: accounts.map((a) => ({ id: a.id, source: sourceOf(a.source).id, last4: a.last4, ...(a.card === true ? { card: true } : {}) })),
    statements: list(r.statements).filter((s) => own(s) && isText(s.id) && isText(s.from) && DAY.test(s.from) && isText(s.to) && DAY.test(s.to) && isWhole(s.rows)) as unknown as StatementInfo[],
    txns: list(r.txns).filter((t) => own(t) && isText(t.id) && isText(t.date) && DAY.test(t.date) && isText(t.text) && isWhole(t.amount) && (t.balance === null || isWhole(t.balance))) as unknown as Txn[],
    holdings: mergeHoldings(holdings),
    // A save from before totals were kept still has its latest list.
    worth: merged,
    seen: ids(r.seen),
    depository: ids(r.depository),
    reread: r.reread === true || (r.v !== 2 && merged.length > 0),
    categories: Object.fromEntries(Object.entries(record(r.categories)).filter((e): e is [string, CategoryId] => isCategory(e[1]))),
    limit: isWhole(r.limit) && r.limit >= 0 ? r.limit : null,
    targets: Object.fromEntries(Object.entries(record(r.targets)).filter(([id, n]) => ASSETS.some((a) => a.id === id) && isWhole(n) && n > 0 && n <= 100)),
    trades: list(r.trades).filter((t) => isText(t.id) && isText(t.isin) && isText(t.date) && DAY.test(t.date) && isWhole(t.amount) && typeof t.units === 'number' && Number.isFinite(t.units)) as unknown as Trade[],
    own: list(r.own).filter((o) => isText(o.id) && isText(o.name) && isOwnKind(o.kind) && isWhole(o.value) && o.value >= 0 && isText(o.on) && DAY.test(o.on) && (o.matures === null || (isText(o.matures) && DAY.test(o.matures)))) as unknown as OwnItem[],
    goals: list(r.goals).filter((g) => isText(g.id) && isText(g.name) && isWhole(g.target) && g.target > 0 && (g.unit === 'amount' || g.unit === 'months') && (g.by === null || (isText(g.by) && /^\d{4}-\d{2}$/.test(g.by))) && Array.isArray(g.from) && g.from.every(isText)) as unknown as Goal[],
    plan: planOf(r.plan),
    caps: Object.fromEntries(Object.entries(record(r.caps)).filter((e): e is [CategoryId, number] => isCategory(e[0]) && isWhole(e[1]) && e[1] > 0)),
    typed: list(r.typed).filter((t) => isText(t.id) && isText(t.name) && isText(t.date) && DAY.test(t.date) && isWhole(t.amount) && t.amount !== 0 && isCategory(t.category)).map((t) => ({ id: t.id, date: t.date, name: t.name, amount: t.amount, category: t.category }) as Typed),
    done: ids(r.done),
    travel: {
      been: codes(travel.been),
      not: codes(travel.not),
      trips: list(travel.trips).filter((t) => isText(t.id) && isText(t.name) && t.name !== '' && isText(t.from) && DAY.test(t.from) && isText(t.to) && DAY.test(t.to) && t.from <= t.to).map((t) => ({ id: t.id, name: t.name, from: t.from, to: t.to }) as OwnTrip),
      hidden: ids(travel.hidden),
      out: ids(travel.out),
    },
  }
}

export const isEmptyMoney = (s: MoneyState): boolean => s.txns.length === 0 && s.holdings.length === 0 && s.own.length === 0 && s.trades.length === 0 && s.typed.length === 0 && s.plan === null

/** Adds what was read. A row or a statement read before is not added twice. */
export function addRead(state: MoneyState, found: ReadStatement[]): MoneyState {
  const accounts = new Map(state.accounts.map((a) => [a.id, a]))
  const statements = new Map(state.statements.map((s) => [s.id, s]))
  const txns = new Map(state.txns.map((t) => [t.id, t]))
  const holdings = [...state.holdings]
  const worth = [...state.worth]
  const trades = new Map(state.trades.map((t) => [t.id, t]))
  for (const f of found) {
    if (f.kind === 'account') {
      accounts.set(f.account.id, f.account)
      statements.set(f.info.id, f.info)
      for (const t of f.txns) txns.set(t.id, t)
    } else if (f.kind === 'holdings') {
      worth.push(worthOf(f.holdings))
      holdings.push(f.holdings)
      for (const t of f.trades ?? []) trades.set(t.id, t)
    }
  }
  return {
    ...state,
    accounts: [...accounts.values()],
    statements: [...statements.values()].sort((a, b) => a.from.localeCompare(b.from)),
    txns: [...txns.values()].sort((a, b) => a.date.localeCompare(b.date)),
    holdings: mergeHoldings(holdings),
    worth: mergeWorth(worth),
    trades: [...trades.values()].sort((a, b) => a.date.localeCompare(b.date)),
  }
}

/** Adds a broker's trades. */
export function addTrades(state: MoneyState, found: Trade[]): MoneyState {
  return { ...state, trades: [...new Map([...state.trades, ...found].map((t) => [t.id, t])).values()].sort((a, b) => a.date.localeCompare(b.date)) }
}
