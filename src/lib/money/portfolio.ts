// What the holdings statements say when they are laid side by side: what was
// put in, what the market added, and which holdings did it. Pure; amounts are
// paise.
//
// Two statements are enough, and no purchase price is needed. Between them,
// growth is the change in price on the units held before, and what was added is
// the new units at the new price. The two always sum to the change in value.

import { addMonths, monthOf } from './dates'
import type { MoneyState } from './money-state'
import { REGIONS, type RegionId } from './region'
import type { SourceId } from './sources'
import type { Holding, HoldingsInfo } from './types'

export type AssetId = 'equity' | 'mixed' | 'shares' | 'debt' | 'gold' | 'cash' | 'other'

export const ASSETS: { id: AssetId; name: string }[] = [
  { id: 'equity', name: 'Equity funds' },
  { id: 'shares', name: 'Shares' },
  { id: 'mixed', name: 'Mixed funds' },
  { id: 'debt', name: 'Debt funds and bonds' },
  { id: 'gold', name: 'Gold and silver' },
  { id: 'cash', name: 'Liquid funds' },
  { id: 'other', name: 'Everything else' },
]
export const assetName = (id: AssetId, region: RegionId = 'in'): string => REGIONS[region].assets[id] ?? ASSETS.find((a) => a.id === id)!.name

/** What kind of thing a holding is, from its code and its own name. */
export function assetOf(h: Pick<Holding, 'kind' | 'name'>): AssetId {
  if (h.kind === 'gold' || /\bgold\b|\bsilver\b|goldbees|silverbees/i.test(h.name) && h.kind !== 'share') return 'gold'
  if (h.kind === 'bond') return 'debt'
  if (/\b(reit|invit)\b|infrastructure investment trust|real estate investment/i.test(h.name)) return 'other'
  if (h.kind === 'share') return 'shares'
  if (h.kind !== 'fund') return 'other'
  if (/liquid|overnight|money market|\bcash\b/i.test(h.name)) return 'cash'
  if (/hybrid|balanced|multi.?asset|asset allocat|equity savings|arbitrage|target date|target 20\d\d|freedom|\blife ?path|(?<!\()retirement|children/i.test(h.name)) return 'mixed'
  if (/debt|\bbond|gilt|duration|aggregate|fixed income|\btips\b|municipal|credit risk|floater|floating|\bincome\b|fixed (maturity|term)|\bfmp\b|g-?sec|\bsdl\b|banking (&|and) psu|short term|treasury/i.test(h.name)) return 'debt'
  return 'equity'
}

/** One holding between two statements. */
export interface Move {
  key: string
  name: string
  asset: AssetId
  before: number
  after: number
  added: number
  grew: number
  /** Units bought (above zero) or sold. A split is neither. */
  units: number
  split: boolean
}

export interface Point {
  asOf: string
  month: string
  total: number
  /** Since the point before; zero on the first. */
  added: number
  grew: number
  /** Growth over the value at the point before. */
  rate: number
  /** The first value, plus everything added since. */
  put: number
  /** Months with no statement just before this one. */
  missing: string[]
  moves: Move[]
  /** The statement's own total less what was read. Null when it prints none. */
  short: number | null
}

export interface Position {
  key: string
  isin: string
  /** Every code it has had: a split or a merger gives a share a new one. */
  isins: string[]
  splits: { asOf: string; by: number }[]
  name: string
  asset: AssetId
  /** Zero once sold. */
  value: number
  units: number
  /** What was paid for what is held now, where the broker says. */
  cost?: number
  share: number
  start: number
  added: number
  gain: number
  /** A year's return, allowing for when money went in. Null under a year. */
  rate: number | null
  since: string
  plan: 'direct' | 'regular' | null
  /** `price` is in today's shares: earlier ones are adjusted for splits. */
  points: { asOf: string; units: number; price: number; value: number; added: number; put: number }[]
}

export interface Fall {
  depth: number
  from: string
  low: string
  /** When it was made up again; null while it is not. */
  back: string | null
}

export interface Year {
  year: string
  added: number
  grew: number
  rate: number
  end: number
  from: string
  to: string
}

export interface Portfolio {
  points: Point[]
  total: number
  start: number
  added: number
  grew: number
  /** A year's return, allowing for when money went in. Null under a year. */
  rate: number | null
  /** Growth of one rupee over the whole time, whatever was added when. */
  change: number
  fall: Fall | null
  years: Year[]
  /** Held now, the largest first. */
  positions: Position[]
  sold: Position[]
  mix: { id: AssetId; name: string; value: number; share: number }[]
}

interface Snapshot extends HoldingsInfo {
  month: string
}

const isDepository = (id: SourceId) => id === 'nsdl' || id === 'cdsl'

/**
 * One statement a month. NSDL's and CDSL's each list everything a person
 * holds, so adding them up would count it twice: the place with the most
 * statements is used, and the other depository only fills its gaps.
 */
export function snapshots(state: Pick<MoneyState, 'holdings'> & Partial<Pick<MoneyState, 'region'>>): Snapshot[] {
  if (state.region === 'us') return addedUp(state.holdings)
  const count = new Map<SourceId, number>()
  for (const h of state.holdings) count.set(h.source, (count.get(h.source) ?? 0) + 1)
  const ranked = [...count].sort((a, b) => Number(isDepository(b[0])) - Number(isDepository(a[0])) || b[1] - a[1]).map(([id]) => id)
  if (!ranked.length) return []
  const use = isDepository(ranked[0]) ? ranked.filter(isDepository) : [ranked[0]]
  const months = new Map<string, Snapshot>()
  for (const source of [...use].reverse()) for (const h of state.holdings) if (h.source === source) months.set(monthOf(h.asOf), { ...h, month: monthOf(h.asOf) })
  return [...months.values()].sort((a, b) => a.asOf.localeCompare(b.asOf))
}

/**
 * American brokers each list only what is held with them, so a month is all of
 * them together. One with no list that month counts as it last stood.
 */
function addedUp(holdings: HoldingsInfo[]): Snapshot[] {
  const at = new Map<string, HoldingsInfo>()
  const months = new Map<string, Snapshot>()
  for (const h of holdings) {
    at.set(`${h.source}${h.place ?? ''}`, h)
    months.set(monthOf(h.asOf), { source: h.source, asOf: h.asOf, items: [...at.values()].flatMap((x) => x.items), printed: null, month: monthOf(h.asOf) })
  }
  return [...months.values()]
}

const YEAR_MS = 365 * 86_400_000
const yearsBetween = (a: string, b: string): number => (Date.parse(b) - Date.parse(a)) / YEAR_MS
/** Below this, a return a year would be a guess dressed up as a fact. */
export const LEAST_YEARS = 0.95

/** The steady yearly rate at which these payments grow to `end`. Payments in are positive. */
export function yearlyRate(flows: { on: string; amount: number }[], end: { on: string; amount: number }): number | null {
  const inflow = flows.reduce((n, f) => n + Math.max(0, f.amount), 0)
  if (!flows.length || inflow <= 0) return null
  const at = (r: number) => flows.reduce((n, f) => n + f.amount * (1 + r) ** yearsBetween(f.on, end.on), 0) - end.amount
  let [low, high] = [-0.99, 10]
  if (at(low) > 0 || at(high) < 0) return null
  for (let i = 0; i < 100; i++) {
    const mid = (low + high) / 2
    if (at(mid) < 0) low = mid
    else high = mid
  }
  return (low + high) / 2
}

/** Units went up and the price came down by the same factor: a split or a bonus, not a purchase. */
function isSplit(before: Holding, after: Holding): boolean {
  const units = after.units / before.units
  const price = after.value / after.units / (before.value / before.units)
  return (units >= 1.45 || units <= 0.55) && Math.abs(units * price - 1) < 0.22 && Math.abs(Math.log(price)) > 0.3
}

/** Follows each holding from one statement to the next, across the new code a share gets when it splits or merges. */
function follow(snaps: Snapshot[]): Map<string, Holding>[] {
  const keyOf = new Map<string, string>()
  return snaps.map((snap, i) => {
    const before = i ? snaps[i - 1].items : []
    const now = new Set(snap.items.map((h) => h.isin))
    const was = new Set(before.map((h) => h.isin))
    const gone = before.filter((h) => !now.has(h.isin))
    const out = new Map<string, Holding>()
    for (const h of snap.items) {
      if (!was.has(h.isin) && !keyOf.has(h.isin) && h.kind === 'share') {
        const old = gone.find((g) => g.kind === 'share' && g.isin.slice(0, 7) === h.isin.slice(0, 7) && Math.abs(h.value / g.value - 1) < 0.3)
        if (old) keyOf.set(h.isin, keyOf.get(old.isin) ?? old.isin)
      }
      const key = keyOf.get(h.isin) ?? h.isin
      const twice = out.get(key)
      out.set(key, twice ? { ...h, units: h.units + twice.units, value: h.value + twice.value, cost: h.cost !== undefined && twice.cost !== undefined ? h.cost + twice.cost : undefined } : h)
    }
    return out
  })
}

function moveOf(key: string, before: Holding | undefined, after: Holding | undefined): Move {
  const h = (after ?? before)!
  const [v0, v1] = [before?.value ?? 0, after?.value ?? 0]
  const base = { key, name: h.name, asset: assetOf(h), before: v0, after: v1, split: false }
  if (!before || !after) return { ...base, added: v1 - v0, grew: 0, units: (after?.units ?? 0) - (before?.units ?? 0) }
  if (before.isin !== after.isin || isSplit(before, after)) return { ...base, added: 0, grew: v1 - v0, units: 0, split: true }
  const units = after.units - before.units
  // Statements round units to three places, so a hair's difference is not a purchase.
  const added = Math.abs(units) < 0.0015 ? 0 : Math.round((units * v1) / after.units)
  return { ...base, added, grew: v1 - v0 - added, units: added ? units : 0 }
}

function monthsBetween(a: string, b: string): string[] {
  const out: string[] = []
  for (let m = addMonths(a, 1); m < b; m = addMonths(m, 1)) out.push(m)
  return out
}

function deepestFall(points: Point[]): Fall | null {
  let [index, peak, peakAt] = [1, 1, 0]
  let worst: Fall | null = null
  const line = points.map((p) => (index *= 1 + p.rate))
  line.forEach((v, i) => {
    if (v >= peak) [peak, peakAt] = [v, i]
    else if (1 - v / peak > (worst?.depth ?? 0)) {
      const top = peak
      const back = line.findIndex((x, j) => j > i && x >= top)
      worst = { depth: 1 - v / peak, from: points[peakAt].asOf, low: points[i].asOf, back: back < 0 ? null : points[back].asOf }
    }
  })
  return worst
}

const planOf = (name: string): Position['plan'] => (/\bdirect\b/i.test(name) ? 'direct' : /\bregular\b|\breg\b/i.test(name) ? 'regular' : null)

export interface Scope {
  /** The first month to count from; the statement on or after it is the start. */
  from?: string
  asset?: AssetId | null
}

/** Everything the portfolio page says about a stretch of time, for all of it or for one kind of holding. */
export function buildPortfolio(state: Pick<MoneyState, 'holdings'> & Partial<Pick<MoneyState, 'region'>>, { from, asset }: Scope = {}): Portfolio | null {
  const all = snapshots(state)
  const followed = follow(all)
  let first = from ? all.findIndex((s) => s.month >= from) : 0
  const mine = followed.map((m) => (asset ? new Map([...m].filter(([, h]) => assetOf(h) === asset)) : m))
  while (first >= 0 && first < all.length && mine[first].size === 0) first++
  if (first < 0 || first >= all.length) return null
  const snaps = all.slice(first)
  const held = mine.slice(first)

  let put = 0
  const points = snaps.map((s, i): Point => {
    const now = held[i]
    const total = [...now.values()].reduce((n, h) => n + h.value, 0)
    const read = s.items.reduce((n, h) => n + h.value, 0)
    const short = s.printed === null ? null : s.printed - read
    if (!i) {
      put = total
      return { asOf: s.asOf, month: s.month, total, added: 0, grew: 0, rate: 0, put, missing: [], moves: [], short }
    }
    const before = held[i - 1]
    const moves = [...new Set([...now.keys(), ...before.keys()])].map((k) => moveOf(k, before.get(k), now.get(k)))
    const [added, grew, was] = [moves.reduce((n, m) => n + m.added, 0), moves.reduce((n, m) => n + m.grew, 0), moves.reduce((n, m) => n + m.before, 0)]
    put += added
    return { asOf: s.asOf, month: s.month, total, added, grew, rate: was ? grew / was : 0, put, missing: monthsBetween(snaps[i - 1].month, s.month), moves, short }
  })
  const last = points.at(-1)!
  const long = yearsBetween(points[0].asOf, last.asOf) >= LEAST_YEARS
  const flows = points.map((p, i) => ({ on: p.asOf, amount: i ? p.added : p.total }))

  const every: Position[] = [...new Set(held.flatMap((m) => [...m.keys()]))].map((key) => {
    const at = held.findIndex((m) => m.has(key))
    const list: Position['points'] = []
    let mineIn = 0
    for (let i = at; i < held.length; i++) {
      const h = held[i].get(key)
      const move = points[i].moves.find((m) => m.key === key)
      if (!h && !move) continue
      const added = i === at ? (move?.added ?? h!.value) : (move?.added ?? 0)
      mineIn += added
      list.push({ asOf: snaps[i].asOf, units: h?.units ?? 0, price: h ? h.value / h.units : 0, value: h?.value ?? 0, added, put: mineIn })
    }
    const splits: Position['splits'] = []
    // After a split, older prices are shown in today's shares, or the line would fall off a cliff that no one felt.
    for (let i = list.length - 1, by = 1; i > 0; i--) {
      const split = points.find((p) => p.asOf === list[i].asOf)!.moves.find((m) => m.key === key)?.split
      if (split) {
        by *= list[i].units / list[i - 1].units
        splits.unshift({ asOf: list[i].asOf, by: list[i].units / list[i - 1].units })
      }
      list[i - 1].price /= by
    }
    const latest = held.findLast((m) => m.has(key))!.get(key)!
    const now = held.at(-1)!.get(key)
    const start = at === 0 ? list[0].value : 0
    const added = list.reduce((n, p) => n + p.added, 0) - start
    const value = now?.value ?? 0
    const end = list.at(-1)!
    return {
      key,
      isin: latest.isin,
      isins: [...new Set(held.flatMap((m) => m.get(key)?.isin ?? []))],
      splits,
      name: latest.name,
      asset: assetOf(latest),
      value,
      units: now?.units ?? 0,
      ...(now?.cost !== undefined ? { cost: now.cost } : {}),
      share: last.total ? value / last.total : 0,
      start,
      added,
      gain: value - start - added,
      rate: yearsBetween(list[0].asOf, end.asOf) >= LEAST_YEARS ? yearlyRate(list.filter((p, i) => i === 0 || p.added).map((p) => ({ on: p.asOf, amount: p.added })), { on: end.asOf, amount: end.value }) : null,
      since: list[0].asOf,
      plan: latest.kind === 'fund' ? planOf(latest.name) : null,
      points: list,
    }
  })
  const positions = every.filter((p) => p.value > 0).sort((a, b) => b.value - a.value)

  const years = [...new Set(points.slice(1).map((p) => p.month.slice(0, 4)))].map((year): Year => {
    const own = points.slice(1).filter((p) => p.month.startsWith(year))
    return { year, added: own.reduce((n, p) => n + p.added, 0), grew: own.reduce((n, p) => n + p.grew, 0), rate: own.reduce((n, p) => n * (1 + p.rate), 1) - 1, end: own.at(-1)!.total, from: points[points.indexOf(own[0]) - 1].asOf, to: own.at(-1)!.asOf }
  })

  return {
    points,
    total: last.total,
    start: points[0].total,
    added: last.put - points[0].total,
    grew: last.total - last.put,
    rate: long ? yearlyRate(flows, { on: last.asOf, amount: last.total }) : null,
    change: points.reduce((n, p) => n * (1 + p.rate), 1) - 1,
    fall: deepestFall(points),
    years,
    positions,
    sold: every.filter((p) => p.value === 0),
    mix: ASSETS.map(({ id }) => ({ id, name: assetName(id, state.region), value: positions.filter((p) => p.asset === id).reduce((n, p) => n + p.value, 0) }))
      .filter((a) => a.value > 0)
      .map((a) => ({ ...a, share: a.value / last.total }))
      .sort((a, b) => b.value - a.value),
  }
}

export interface Against {
  /** What the same money would be worth at each point. */
  values: number[]
  total: number
  rate: number | null
}

/** The same money, put into one fund on the same days. `priceIn` gives that fund's price at a month's end. */
export function sameMoneyIn(p: Portfolio, priceIn: (month: string) => number | undefined): Against | null {
  let units = 0
  const values: number[] = []
  for (const [i, point] of p.points.entries()) {
    const price = priceIn(point.month)
    if (!price) return null
    units += (i ? point.added : point.total) / price
    values.push(Math.round(units * price))
  }
  const last = p.points.at(-1)!
  const long = yearsBetween(p.points[0].asOf, last.asOf) >= LEAST_YEARS
  return { values, total: values.at(-1)!, rate: long ? yearlyRate(p.points.map((x, i) => ({ on: x.asOf, amount: i ? x.added : x.total })), { on: last.asOf, amount: values.at(-1)! }) : null }
}

/** Which statements are in, month by month, and which months have none. */
export function statementsRead(state: Pick<MoneyState, 'region' | 'holdings' | 'worth' | 'depository' | 'seen' | 'reread'>): { read: number; found: number; unread: number; totalsOnly: number; matched: number; checked: number; gaps: string[] } {
  const snaps = snapshots(state)
  const seen = new Set(state.seen)
  const unread = state.depository.filter((id) => !seen.has(id)).length
  const full = new Set(state.holdings.map((h) => `${h.source} ${h.asOf}`))
  const printed = snaps.filter((s) => s.printed !== null)
  return {
    read: snaps.length,
    found: snaps.length + unread,
    unread,
    totalsOnly: state.worth.filter((w) => isDepository(w.source) && !full.has(`${w.source} ${w.asOf}`)).length,
    checked: printed.length,
    matched: printed.filter((s) => Math.abs(s.printed! - s.items.reduce((n, h) => n + h.value, 0)) <= 100).length,
    gaps: snaps.slice(1).flatMap((s, i) => monthsBetween(snaps[i].month, s.month)),
  }
}
