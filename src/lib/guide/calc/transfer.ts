// The forward calculation: card points in, programme units out, within every
// limit the data defines. The only place transfer numbers are computed.

import type { DataIndex } from './data'
import type { Allowance, AllowanceState, CapTerm, Ledger, Limit, MinTerms, Ratio, Route, TransferResult, When } from './types'

// ---------------------------------------------------------------------------
// Terms in force on a date
// ---------------------------------------------------------------------------

export interface TermsAt {
  status: 'ok' | 'unconfirmed' | 'unclear'
  ratio: Ratio | null
  caps: CapTerm[] | null
  /** True when the terms come from an announced change. */
  changed: boolean
}

/** True when an announced change applies under `when`. */
export function changeApplies(route: Route, when: When): boolean {
  return when !== 'today' && route.change !== null && route.change.effective <= when
}

/** The rate and caps of a route today, or after the announced changes up to `when`. */
export function termsAt(index: DataIndex, route: Route, when: When): TermsAt {
  if (route.tier === 'unconfirmed' || route.ratio === null) return { status: 'unconfirmed', ratio: null, caps: null, changed: false }
  if (changeApplies(route, when) && route.change) {
    if (route.change.ratio === null) return { status: 'unclear', ratio: null, caps: null, changed: true }
    return { status: 'ok', ratio: route.change.ratio, caps: index.capTerms(route.change.caps), changed: true }
  }
  return { status: 'ok', ratio: route.ratio, caps: index.capTerms(route.caps), changed: false }
}

/**
 * The dates a reader can switch to for these cards: every announced transfer
 * change, soonest first. "today" is always available and is not listed.
 */
export function changeDates(index: DataIndex, cards: string[]): string[] {
  const set = new Set(cards.flatMap((c) => index.routesForCard(c)).flatMap((r) => (r.change ? [r.change.effective] : [])))
  return [...set].sort()
}

// ---------------------------------------------------------------------------
// Allowances
// ---------------------------------------------------------------------------

/**
 * The yearly and monthly allowances a transfer on this route draws on. Two
 * transfers draw on the same allowance exactly when their ids are equal:
 * - a shared card-points cap (Axis Group A/B, HDFC SmartBuy, Kotak per account)
 *   is one allowance per card and group: `card:<slug>:<period>:<group|all>`;
 * - an unshared card-points cap belongs to the card and programme;
 * - a cap in programme units (Miles & More's own yearly limit) is the
 *   programme's, shared by every card of the bank: `programme:<bank>:<slug>:<period>`.
 * Per-transaction caps limit one transfer, not the period, so they are not allowances.
 */
export function allowancesFor(route: Route, card: string, caps: CapTerm[] | null): Allowance[] {
  return (caps ?? []).flatMap((t): Allowance[] => {
    if (t.period === 'transaction') return []
    const period = t.period === 'month' ? 'month' : 'year'
    const base = {
      amount: t.amount, unit: t.unit, counts: t.counts, period, readAsYear: t.period === 'transaction_or_year',
      shared: t.shared, sharedWith: t.sharedWith, group: t.group, per: t.per,
    } as const
    if (t.counts === 'programme_units') return [{ ...base, id: `programme:${route.bank}:${route.programme}:${period}`, card: null }]
    const id = t.shared ? `card:${card}:${period}:${t.group ?? 'all'}` : `card:${card}:${route.programme}:${period}`
    return [{ ...base, id, card }]
  })
}

function perTransactionCaps(caps: CapTerm[] | null): CapTerm[] {
  return (caps ?? []).filter((t) => t.period === 'transaction' && t.counts === 'card_points')
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

/** Points move in whole steps: the ratio's own block (5 points = 4 miles) and the bank's multiple, whichever is coarser. */
export function stepOf(ratio: Ratio, min: MinTerms | null): number {
  const m = min?.multipleOf ?? 1
  return (ratio[0] * m) / gcd(ratio[0], m)
}

/** Programme units from whole steps of card points. */
export function milesFor(points: number, ratio: Ratio): number {
  return Math.floor(points / ratio[0]) * ratio[1]
}

/** Most card points (whole steps) whose units stay within `units`. */
function pointsWithinUnits(units: number, ratio: Ratio, step: number): number {
  const unitsPerStep = (step / ratio[0]) * ratio[1]
  return Math.floor(units / unitsPerStep) * step
}

/** Card points this allowance still lets through, in whole steps. */
export function roomInPoints(a: Allowance, remaining: number, ratio: Ratio, step: number): number {
  if (remaining <= 0) return 0
  return a.counts === 'card_points' ? Math.floor(remaining / step) * step : pointsWithinUnits(remaining, ratio, step)
}

/** A copy of the ledger with this transfer's use added. */
export function addToLedger(ledger: Ledger, states: AllowanceState[]): Ledger {
  const next: Record<string, number> = { ...ledger }
  for (const s of states) next[s.allowance.id] = (next[s.allowance.id] ?? 0) + s.uses
  return next
}

// ---------------------------------------------------------------------------
// transfer()
// ---------------------------------------------------------------------------

export interface TransferOptions {
  /** What earlier transfers in the same period have used (see allocate()). */
  ledger?: Ledger
}

function empty(card: string, programme: string, asked: number, when: When, route: Route | null, status: TransferResult['status'], changed = false): TransferResult {
  return {
    status, card, programme, route, tier: route?.tier ?? null, when, changed, ratio: null,
    asked, pointsUsed: 0, miles: 0, limits: [], allowances: [], transactions: 0,
  }
}

/**
 * What `points` card points become in a programme, today or after the
 * announced changes up to `when`:
 * 1. every yearly or monthly allowance cuts the points to what is left of it
 *    (after what the ledger says earlier transfers used);
 * 2. points move in whole steps (the ratio's block and the bank's multiple);
 * 3. below the minimum (card points, or the programme's own minimum units)
 *    nothing moves;
 * 4. a per-transaction cap splits the transfer into several transactions.
 * Unconfirmed routes never produce a number.
 */
export function transfer(index: DataIndex, card: string, programme: string, points: number, when: When = 'today', options: TransferOptions = {}): TransferResult {
  const asked = Math.max(0, Math.floor(Number.isFinite(points) ? points : 0))
  const route = index.route(card, programme)
  if (!route) return empty(card, programme, asked, when, null, 'no-route')
  const terms = termsAt(index, route, when)
  if (terms.status !== 'ok' || !terms.ratio) return empty(card, programme, asked, when, route, terms.status, terms.changed)

  const ratio = terms.ratio
  const ledger = options.ledger ?? {}
  const step = stepOf(ratio, route.min)
  const allowances = allowancesFor(route, card, terms.caps)
  const limits: Limit[] = []
  let p = asked

  for (const a of allowances) {
    const room = roomInPoints(a, a.amount - (ledger[a.id] ?? 0), ratio, step)
    if (room < p) {
      p = room
      limits.push({ kind: 'allowance', allowanceId: a.id, allowed: room })
    }
  }
  const stepped = Math.floor(p / step) * step
  if (stepped < p) limits.push({ kind: 'step', step, dropped: p - stepped })
  p = stepped

  const min = route.min
  let miles = milesFor(p, ratio)
  if (p > 0 && min && ((min.points !== null && p < min.points) || (min.programmeUnits !== null && miles < min.programmeUnits))) {
    limits.push({ kind: 'minimum', points: min.points, programmeUnits: min.programmeUnits })
    p = 0
    miles = 0
  }

  const txnCaps = perTransactionCaps(terms.caps)
  const perTxn = txnCaps.length ? Math.min(...txnCaps.map((t) => t.amount)) : Number.POSITIVE_INFINITY
  const transactions = p === 0 ? 0 : Number.isFinite(perTxn) ? Math.ceil(p / perTxn) : 1

  const states: AllowanceState[] = allowances.map((a) => {
    const usedBefore = ledger[a.id] ?? 0
    const uses = a.counts === 'card_points' ? p : miles
    return { allowance: a, usedBefore, uses, remaining: Math.max(0, a.amount - usedBefore - uses) }
  })

  return { status: 'ok', card, programme, route, tier: route.tier, when, changed: terms.changed, ratio, asked, pointsUsed: p, miles, limits, allowances: states, transactions }
}

/** The most card points one period still lets through on this route (Infinity when nothing caps it). */
export function roomLeft(index: DataIndex, card: string, programme: string, when: When = 'today', ledger: Ledger = {}): number {
  const route = index.route(card, programme)
  if (!route) return 0
  const terms = termsAt(index, route, when)
  if (terms.status !== 'ok' || !terms.ratio) return 0
  const step = stepOf(terms.ratio, route.min)
  return allowancesFor(route, card, terms.caps)
    .reduce((room, a) => Math.min(room, roomInPoints(a, a.amount - (ledger[a.id] ?? 0), terms.ratio as Ratio, step)), Number.POSITIVE_INFINITY)
}

// ---------------------------------------------------------------------------
// Allocation across a shared allowance
// ---------------------------------------------------------------------------

export interface Send {
  programme: string
  points: number
}

export interface Allocation {
  results: TransferResult[]
  /** The ledger after every send, to chain further allocations in the same period. */
  ledger: Ledger
}

/**
 * Several transfers from one card in the same period, in order. Each draws on
 * what the earlier ones left of any allowance they share (Axis Group A,
 * HDFC's monthly SmartBuy cap), so sending to one partner leaves less for the rest.
 */
export function allocate(index: DataIndex, card: string, sends: Send[], when: When = 'today', ledger: Ledger = {}): Allocation {
  let current = ledger
  const results = sends.map((s) => {
    const r = transfer(index, card, s.programme, s.points, when, { ledger: current })
    current = addToLedger(current, r.allowances)
    return r
  })
  return { results, ledger: current }
}

export interface CardAllowance {
  allowance: Allowance
  /** Programmes that draw on it, in data order. */
  programmes: string[]
  used: number
  remaining: number
}

/** A card's yearly and monthly allowances and the partners that share each one, for meters. */
export function allowancesForCard(index: DataIndex, card: string, when: When = 'today', ledger: Ledger = {}): CardAllowance[] {
  const map = new Map<string, CardAllowance>()
  for (const route of index.routesForCard(card)) {
    const terms = termsAt(index, route, when)
    if (terms.status !== 'ok') continue
    for (const a of allowancesFor(route, card, terms.caps)) {
      const entry = map.get(a.id)
      if (entry) {
        entry.programmes.push(route.programme)
        continue
      }
      const used = ledger[a.id] ?? 0
      map.set(a.id, { allowance: a, programmes: [route.programme], used, remaining: Math.max(0, a.amount - used) })
    }
  }
  return [...map.values()]
}
