// The money page's data, as plain values. Amounts are whole paise (integers),
// so sums are exact; a payment out is negative. Dates are ISO days.

import type { Trade } from './trades'
import type { SourceId } from './sources'

export interface Txn {
  /** Stable across overlapping statements: the same row read twice has the same id. */
  id: string
  account: string
  date: string
  /** The bank's own words for it. */
  text: string
  /** Paise. Negative: money out. */
  amount: number
  /** Paise, after this row; null when the statement prints none. */
  balance: number | null
}

export interface Account {
  id: string
  source: SourceId
  /** The last four digits only. The full number is never kept. */
  last4: string
  /** A credit card read from its own list: what it owes counts as owed. */
  card?: boolean
}

/** One statement that was read. */
export interface StatementInfo {
  id: string
  account: string
  from: string
  to: string
  rows: number
  /** Every row adds up to the balance the bank printed beside it. */
  adds: boolean
}

export interface Holding {
  isin: string
  name: string
  kind: 'fund' | 'share' | 'bond' | 'gold' | 'other'
  units: number
  /** Paise. */
  value: number
  /** What was paid for it, where the broker's list says. */
  cost?: number
}

export interface HoldingsInfo {
  source: SourceId
  /** Which of several accounts there, for a broker that lists each alone. */
  place?: string
  asOf: string
  items: Holding[]
  /** The total the statement itself prints, in paise; null when none was found. */
  printed: number | null
}

/** What one holdings statement came to. Older saves kept only this for all but the latest. */
export interface Worth {
  source: SourceId
  place?: string
  asOf: string
  /** Paise. */
  total: number
}

/** What one PDF turned out to be. */
export type ReadStatement =
  | { kind: 'account'; account: Account; info: StatementInfo; txns: Txn[] }
  | { kind: 'holdings'; holdings: HoldingsInfo; trades?: Trade[] }
  | { kind: 'card' }
  | { kind: 'unknown' }
