// What the money page keeps in this browser, as plain data: the rows read from
// statements, what is held, and the visitor's own choices. No passwords, no
// full account numbers, no Google access. Pure: no React, no window.

import { isCategory, type CategoryId } from './payees'
import { sourceOf } from './sources'
import type { Account, HoldingsInfo, ReadStatement, StatementInfo, Txn, Worth } from './types'

export const MONEY_STORAGE_KEY = 'pm.money'

export interface MoneyState {
  v: 1
  accounts: Account[]
  statements: StatementInfo[]
  txns: Txn[]
  /** The latest list from each place that holds shares and funds. */
  holdings: HoldingsInfo[]
  /** What every such statement came to, oldest first. */
  worth: Worth[]
  /** Email attachments already read, so the next look only fetches new ones. */
  seen: string[]
  /** The visitor's own category for a payee, by payee key. */
  categories: Record<string, CategoryId>
  /** Everyday limit in paise; null until the visitor sets one. */
  limit: number | null
}

export const EMPTY_MONEY: MoneyState = { v: 1, accounts: [], statements: [], txns: [], holdings: [], worth: [], seen: [], categories: {}, limit: null }

const DAY = /^\d{4}-\d{2}-\d{2}$/
const isText = (x: unknown): x is string => typeof x === 'string'
const isWhole = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x)
const record = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})
const list = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.map(record) : [])

const worthOf = (h: HoldingsInfo): Worth => ({ source: h.source, asOf: h.asOf, total: h.items.reduce((n, i) => n + i.value, 0) })

/** One total per place and day, oldest first. */
const mergeWorth = (all: Worth[]): Worth[] => [...new Map(all.map((w) => [`${w.source} ${w.asOf}`, w])).values()].sort((a, b) => a.asOf.localeCompare(b.asOf))

/** Turns anything (an older save, a hand edit) into a valid state. Never throws. */
export function sanitizeMoney(raw: unknown): MoneyState {
  const r = record(raw)
  const accounts = list(r.accounts).filter((a) => isText(a.id) && isText(a.source) && isText(a.last4)) as unknown as Account[]
  const known = new Set(accounts.map((a) => a.id))
  const own = (x: Record<string, unknown>) => isText(x.account) && known.has(x.account)
  const holdings = list(r.holdings)
    .filter((h) => isText(h.source) && isText(h.asOf) && DAY.test(h.asOf))
    .map((h): HoldingsInfo => ({ source: sourceOf(h.source as HoldingsInfo['source']).id, asOf: h.asOf as string, items: list(h.items).filter((i) => isText(i.isin) && isText(i.name) && isWhole(i.value) && typeof i.units === 'number') as unknown as HoldingsInfo['items'] }))
  const worth = list(r.worth)
    .filter((w) => isText(w.source) && isText(w.asOf) && DAY.test(w.asOf) && isWhole(w.total))
    .map((w): Worth => ({ source: sourceOf(w.source as Worth['source']).id, asOf: w.asOf as string, total: w.total as number }))
  return {
    v: 1,
    accounts: accounts.map((a) => ({ id: a.id, source: sourceOf(a.source).id, last4: a.last4 })),
    statements: list(r.statements).filter((s) => own(s) && isText(s.id) && isText(s.from) && DAY.test(s.from) && isText(s.to) && DAY.test(s.to) && isWhole(s.rows)) as unknown as StatementInfo[],
    txns: list(r.txns).filter((t) => own(t) && isText(t.id) && isText(t.date) && DAY.test(t.date) && isText(t.text) && isWhole(t.amount) && (t.balance === null || isWhole(t.balance))) as unknown as Txn[],
    holdings,
    // A save from before totals were kept still has its latest list.
    worth: mergeWorth([...holdings.map(worthOf), ...worth]),
    seen: Array.isArray(r.seen) ? r.seen.filter(isText).slice(-2000) : [],
    categories: Object.fromEntries(Object.entries(record(r.categories)).filter((e): e is [string, CategoryId] => isCategory(e[1]))),
    limit: isWhole(r.limit) && r.limit >= 0 ? r.limit : null,
  }
}

export const isEmptyMoney = (s: MoneyState): boolean => s.txns.length === 0 && s.holdings.length === 0

/** Adds what was read. A row or a statement read before is not added twice. */
export function addRead(state: MoneyState, found: ReadStatement[]): MoneyState {
  const accounts = new Map(state.accounts.map((a) => [a.id, a]))
  const statements = new Map(state.statements.map((s) => [s.id, s]))
  const txns = new Map(state.txns.map((t) => [t.id, t]))
  let holdings = state.holdings
  const worth = [...state.worth]
  for (const f of found) {
    if (f.kind === 'account') {
      accounts.set(f.account.id, f.account)
      statements.set(f.info.id, f.info)
      for (const t of f.txns) txns.set(t.id, t)
    } else if (f.kind === 'holdings') {
      worth.push(worthOf(f.holdings))
      const before = holdings.find((h) => h.source === f.holdings.source)
      if (!before || before.asOf <= f.holdings.asOf) holdings = [...holdings.filter((h) => h.source !== f.holdings.source), f.holdings]
    }
  }
  return {
    ...state,
    accounts: [...accounts.values()],
    statements: [...statements.values()].sort((a, b) => a.from.localeCompare(b.from)),
    txns: [...txns.values()].sort((a, b) => a.date.localeCompare(b.date)),
    holdings,
    worth: mergeWorth(worth),
  }
}
