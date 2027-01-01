// How each holding behaves, worked out from month-end statements alone: how
// far it swings, what it moves with, whose swings the portfolio really feels,
// what every purchase became. Pure; amounts are paise, rates are fractions.
//
// Everything is measured between statements, so it is only as fine as a month.
// Prices are already in today's shares (portfolio.ts allows for splits).

import { shortName } from './names'
import { ASSETS, type AssetId, type Portfolio, type Position } from './portfolio'
import { lotsOf, type Trade } from './trades'

/** Fewer shared months than this, and a figure about behaviour would be noise. */
export const LEAST_MONTHS = 8
/** A holding that moves less than this in a usual month hardly moves. */
const STILL = 0.006

/** One holding, laid along the portfolio's own points. */
export interface Track {
  key: string
  name: string
  short: string
  asset: AssetId
  /** Zero once sold. */
  value: number
  share: number
  /** The points it was held at, first and last. */
  from: number
  to: number
  values: number[]
  added: number[]
  /** In today's shares; null where it was not held. */
  prices: (number | null)[]
  /** Change in price since the point before; null where there is none to compare. */
  rates: (number | null)[]
  position: Position
}

export function tracksOf(p: Portfolio): Track[] {
  const at = new Map(p.points.map((x, i) => [x.asOf, i]))
  const order = ASSETS.map((a) => a.id)
  return [...p.positions, ...p.sold]
    .map((x): Track => {
      const n = p.points.length
      const values = Array<number>(n).fill(0)
      const added = Array<number>(n).fill(0)
      const prices = Array<number | null>(n).fill(null)
      for (const q of x.points) {
        const i = at.get(q.asOf)!
        values[i] = q.value
        added[i] = q.added
        if (q.price > 0) prices[i] = q.price
      }
      const held = values.flatMap((v, i) => (v > 0 ? [i] : []))
      return {
        key: x.key,
        name: x.name,
        short: shortName(x.name),
        asset: x.asset,
        value: x.value,
        share: x.share,
        from: held[0] ?? 0,
        to: held.at(-1) ?? 0,
        values,
        added,
        prices,
        rates: prices.map((q, i) => (i && q !== null && prices[i - 1] !== null ? q / prices[i - 1]! - 1 : null)),
        position: x,
      }
    })
    .sort((a, b) => order.indexOf(a.asset) - order.indexOf(b.asset) || b.value - a.value || b.to - a.to)
}

const mean = (v: number[]): number => (v.length ? v.reduce((n, x) => n + x, 0) / v.length : 0)
function covariance(a: number[], b: number[]): number {
  const [ma, mb] = [mean(a), mean(b)]
  return a.length > 1 ? a.reduce((n, x, i) => n + (x - ma) * (b[i] - mb), 0) / (a.length - 1) : 0
}
export const spread = (v: number[]): number => Math.sqrt(covariance(v, v))

/** The months both have a move for. */
function shared(a: (number | null)[], b: (number | null)[]): [number[], number[]] {
  const [x, y]: [number[], number[]] = [[], []]
  a.forEach((v, i) => {
    const w = b[i]
    if (v !== null && w !== null && w !== undefined) {
      x.push(v)
      y.push(w)
    }
  })
  return [x, y]
}

/** How closely two move together: 1 in step, 0 unrelated, -1 opposite. Null without enough months. */
export function together(a: (number | null)[], b: (number | null)[]): number | null {
  const [x, y] = shared(a, b)
  if (x.length < LEAST_MONTHS) return null
  const d = spread(x) * spread(y)
  return d > 1e-9 ? Math.max(-1, Math.min(1, covariance(x, y) / d)) : null
}

export interface Behaviour {
  track: Track
  /** A usual month's move, either way. Null without enough months. */
  swing: number | null
  /** What it does when the market moves 1. */
  pull: number | null
  /** Its part of the whole portfolio's swings. Below zero: it steadies them. */
  risk: number
  up: number
  months: number
  best: { i: number; rate: number } | null
  worst: { i: number; rate: number } | null
  /** Below its highest month end while held. */
  below: number
  high: number
  /** Every other holding, closest first. */
  others: { key: string; r: number }[]
}

export interface Group {
  id: string
  name: string
  keys: string[]
  value: number
  still: boolean
}

export interface Behaviours {
  all: Map<string, Behaviour>
  /** The market it is all measured against, month by month. */
  market: (number | null)[]
  /** What stands for the market. */
  marketName: string
  /** The holding that stands for it, when one of the visitor's own does. */
  marketKey: string | null
  groups: Group[]
  /** A usual month's move of the whole, at today's mix. */
  swing: number
}

const GROWS: AssetId[] = ['equity', 'shares', 'mixed']
const isIndexFund = (t: Track): boolean => t.asset === 'equity' && /nifty\s*(50|100|500)\b|sensex|\b500 index|s ?& ?p 500|total (stock|us|u\.s\.)/i.test(t.name) && !/next\s*50|equal|alpha|momentum|quality|value|low vol/i.test(t.name)

/** The visitor's own index fund if there is one, else all their shares and equity funds together. */
function marketOf(tracks: Track[], points: number): Pick<Behaviours, 'market' | 'marketName' | 'marketKey'> {
  const index = tracks.filter(isIndexFund).sort((a, b) => b.to - b.from - (a.to - a.from))[0]
  if (index && index.from === 0 && index.to === points - 1) return { market: index.rates, marketName: index.short, marketKey: index.key }
  const market = Array.from({ length: points }, (_, i): number | null => {
    if (!i) return null
    const mine = tracks.filter((t) => GROWS.includes(t.asset) && t.rates[i] !== null)
    const base = mine.reduce((n, t) => n + t.values[i - 1], 0)
    return base ? mine.reduce((n, t) => n + t.values[i - 1] * t.rates[i]!, 0) / base : null
  })
  return { market, marketName: 'all your shares and equity funds', marketKey: null }
}

export function behaviours(tracks: Track[], points: number): Behaviours {
  const base = marketOf(tracks, points)
  const held = tracks.filter((t) => t.value > 0)
  const total = held.reduce((n, t) => n + t.value, 0) || 1

  // A holding bought lately has no past of its own here; its kind stands in for the months before.
  const kindMove = (asset: AssetId, i: number): number => {
    const mine = tracks.filter((t) => t.asset === asset && t.rates[i] !== null)
    const was = mine.reduce((n, t) => n + t.values[i - 1], 0)
    return was ? mine.reduce((n, t) => n + t.values[i - 1] * t.rates[i]!, 0) / was : (base.market[i] ?? 0) * (GROWS.includes(asset) ? 1 : 0)
  }
  const months = Array.from({ length: Math.max(0, points - 1) }, (_, k) => k + 1)
  const kinds = new Map(ASSETS.map((a) => [a.id, months.map((i) => kindMove(a.id, i))]))
  const full = new Map(held.map((t) => [t.key, months.map((i, k) => t.rates[i] ?? kinds.get(t.asset)![k])]))
  const whole = months.map((_, k) => held.reduce((n, t) => n + (t.value / total) * full.get(t.key)![k], 0))
  const variance = covariance(whole, whole) || 1
  const marketFull = months.map((i) => base.market[i] ?? 0)
  const marketVariance = covariance(marketFull, marketFull) || 1

  const all = new Map(
    tracks.map((t): [string, Behaviour] => {
      const own = t.rates.flatMap((r, i) => (r === null ? [] : [{ i, rate: r }]))
      const rates = own.map((o) => o.rate)
      const enough = rates.length >= LEAST_MONTHS
      const prices = t.prices.filter((x): x is number => x !== null)
      const high = Math.max(...prices, 0)
      const now = prices.at(-1) ?? 0
      const line = full.get(t.key)
      const [mine, theirs] = shared(t.rates, base.market)
      const v = covariance(theirs, theirs)
      return [
        t.key,
        {
          track: t,
          swing: enough ? spread(rates) : null,
          pull: t.key === base.marketKey ? 1 : mine.length >= LEAST_MONTHS && v > 0 ? covariance(mine, theirs) / v : line ? covariance(line, marketFull) / marketVariance : null,
          risk: line ? ((t.value / total) * covariance(line, whole)) / variance : 0,
          up: rates.filter((r) => r > 0).length,
          months: rates.length,
          best: own.length ? own.reduce((a, b) => (b.rate > a.rate ? b : a)) : null,
          worst: own.length ? own.reduce((a, b) => (b.rate < a.rate ? b : a)) : null,
          below: high ? 1 - now / high : 0,
          high,
          others: tracks.flatMap((o) => {
            const r = o.key === t.key ? null : together(t.rates, o.rates)
            return r === null ? [] : [{ key: o.key, r }]
          }).sort((a, b) => b.r - a.r),
        },
      ]
    }),
  )
  return { ...base, all, groups: groupsOf(held, full), swing: Math.sqrt(covariance(whole, whole)) }
}

/** Above this, on average, holdings count as moving together. */
export const SAME_BET = 0.5

/** Holdings gathered by how closely they move: the closest two join first, until none are close enough. */
function groupsOf(held: Track[], full: Map<string, number[]>): Group[] {
  const still = held.filter((t) => spread(full.get(t.key)!) < STILL)
  const moving = held.filter((t) => !still.includes(t))
  const close = (a: Track, b: Track): number => {
    const [x, y] = [full.get(a.key)!, full.get(b.key)!]
    const d = spread(x) * spread(y)
    return d > 1e-9 ? covariance(x, y) / d : 0
  }
  const pairs = new Map(moving.map((a) => [a.key, new Map(moving.map((b) => [b.key, close(a, b)]))]))
  let sets = moving.map((t) => [t])
  for (;;) {
    let best: { i: number; j: number; r: number } | null = null
    for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) {
      const r = mean(sets[i].flatMap((a) => sets[j].map((b) => pairs.get(a.key)!.get(b.key)!)))
      if (!best || r > best.r) best = { i, j, r }
    }
    if (!best || best.r < SAME_BET) break
    const { i, j } = best
    sets = [...sets.filter((_, k) => k !== i && k !== j), [...sets[i], ...sets[j]]]
  }
  const groups = sets.map((list): Group => {
    const sorted = [...list].sort((a, b) => b.value - a.value)
    const value = list.reduce((n, t) => n + t.value, 0)
    const gold = list.filter((t) => t.asset === 'gold').reduce((n, t) => n + t.value, 0)
    const name = list.length === 1 ? sorted[0].short : gold > value / 2 ? 'Gold' : list.some((t) => t.asset === 'equity') ? 'The market' : list.length === 2 ? `${sorted[0].short} and ${sorted[1].short}` : `${sorted[0].short} and ${list.length - 1} more`
    return { id: sorted[0].key, name, keys: sorted.map((t) => t.key), value, still: false }
  })
  if (still.length) groups.push({ id: 'still', name: 'Hardly moves', keys: [...still].sort((a, b) => b.value - a.value).map((t) => t.key), value: still.reduce((n, t) => n + t.value, 0), still: true })
  return groups.sort((a, b) => b.value - a.value)
}

/** What a holding would be worth if the market moved by `by` and it did what it usually does. */
export const ifMarket = (b: Behaviour, by: number): number => Math.round(b.track.value * Math.max(0, 1 + (b.pull ?? 0) * by))

// ---------------------------------------------------------------------------
// Every purchase
// ---------------------------------------------------------------------------

/** Money that went into one holding on one day (or in one month), and what it is worth now. */
export interface Purchase {
  key: string
  short: string
  asset: AssetId
  on: string
  paid: number
  now: number
  /** now / paid. */
  times: number
  /** Price paid for one of today's units. */
  price: number
  /** From a trade file or a detailed statement, not worked out from units. */
  exact: boolean
}

const YEAR = 365 * 86_400_000

/** How many of today's units one unit bought on `day` has become. */
const splitSince = (x: Position, day: string): number => x.splits.filter((s) => s.asOf > day).reduce((n, s) => n * s.by, 1)

/** A holding's own purchases, oldest first: from its trades when they are all on file, else from the change in units. */
export function purchasesOf(x: Position, trades: Trade[]): Purchase[] {
  const last = x.points.findLast((q) => q.price > 0)
  if (!last) return []
  const base = { key: x.key, short: shortName(x.name), asset: x.asset }
  const known = x.value > 0 ? lotsOf(x, trades, x.points.at(-1)!.asOf) : null
  if (known) {
    return trades
      .filter((t) => x.isins.includes(t.isin) && t.units > 0 && t.amount > 0 && t.date <= last.asOf)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((t) => {
        const units = t.units * splitSince(x, t.date)
        const now = Math.round(units * last.price)
        return { ...base, on: t.date, paid: t.amount, now, times: now / t.amount, price: t.amount / units, exact: true }
      })
  }
  // What was already held at the first statement was bought on a day no one has told us.
  return x.points.filter((q, i) => q.added > 0 && q.price > 0 && (i > 0 || x.start === 0)).map((q) => {
    const now = Math.round((q.added * last.price) / q.price)
    return { ...base, on: q.asOf, paid: q.added, now, times: now / q.added, price: q.price, exact: false }
  })
}

export const everyPurchase = (p: Portfolio, trades: Trade[]): Purchase[] => p.positions.flatMap((x) => purchasesOf(x, trades)).sort((a, b) => a.on.localeCompare(b.on))

/** Did this purchase grow faster than `rate` a year would have? */
export const beats = (b: Pick<Purchase, 'on' | 'times'>, rate: number, today: string): boolean => b.times >= (1 + rate) ** (Math.max(0, Date.parse(today) - Date.parse(b.on)) / YEAR)

/** The average price paid for the units still held, at each of the holding's points, in today's units. */
export function averagePaid(x: Position, trades: Trade[]): { line: (number | null)[]; exact: boolean } {
  const known = x.value > 0 ? lotsOf(x, trades, x.points.at(-1)!.asOf) : null
  const events = known
    ? trades.filter((t) => x.isins.includes(t.isin)).map((t) => ({ on: t.date, units: t.units * splitSince(x, t.date), amount: t.amount })).sort((a, b) => a.on.localeCompare(b.on))
    : x.points.filter((q) => q.added !== 0).map((q, i) => {
        // The last sale is written at no price; its units are all that were left.
        const price = q.price || x.points.findLast((o) => o.price > 0 && o.asOf < q.asOf)?.price || 1
        return { on: q.asOf, units: i === 0 && x.start ? x.start / price : q.added / price, amount: q.added }
      })
  let [units, paid, next] = [0, 0, 0]
  const line = x.points.map((q) => {
    for (; next < events.length && events[next].on <= q.asOf; next++) {
      const e = events[next]
      if (e.units >= 0) [units, paid] = [units + e.units, paid + e.amount]
      else {
        const left = Math.max(0, units + e.units)
        paid = units ? (paid * left) / units : 0
        units = left
      }
    }
    return q.units > 0 && units > 1e-6 ? paid / units : null
  })
  return { line, exact: known !== null }
}

// ---------------------------------------------------------------------------
// Worth a look
// ---------------------------------------------------------------------------

export type Finding =
  | { kind: 'engine'; key: string; gain: number; part: number }
  | { kind: 'asleep'; key: string; rate: number; market: number; behind: number }
  | { kind: 'heavy'; key: string; share: number; risk: number }
  | { kind: 'twins'; key: string; other: string; same: number; of: number; share: number }
  | { kind: 'fallen'; key: string; below: number; high: number }
  | { kind: 'shield'; key: string; up: number; of: number }
  | { kind: 'bought'; key: string; purchase: Purchase }
  | { kind: 'streak'; key: string; months: number; rate: number }

/** Growth from `from` to the end, of one rupee, along a line of monthly moves. */
const grown = (rates: (number | null)[], from: number): number => rates.slice(from + 1).reduce<number>((n, r) => n * (1 + (r ?? 0)), 1)

/** The few things about single holdings most worth a visitor's time, the strongest first, each about a different one. */
export function findings(p: Portfolio, tracks: Track[], b: Behaviours, purchases: Purchase[]): Finding[] {
  const out: { f: Finding; weight: number }[] = []
  const held = tracks.filter((t) => t.value > 0)
  const total = p.total || 1
  const gains = held.reduce((n, t) => n + Math.max(0, t.position.gain), 0)
  const falls = b.market.flatMap((r, i) => (r !== null && r < -0.005 ? [i] : []))

  for (const t of held) {
    const own = b.all.get(t.key)!
    const grows = GROWS.includes(t.asset)
    if (t.position.gain > 0 && gains) {
      const part = t.position.gain / gains
      if (part > 0.12) out.push({ f: { kind: 'engine', key: t.key, gain: t.position.gain, part }, weight: part * 3 })
    }
    if (grows && own.months >= 18 && t.key !== b.marketKey) {
      const mine = grown(t.rates, t.from)
      const market = grown(b.market, t.from)
      // The same money, on the same days, in the market instead.
      const behind = t.added.reduce((n, a, i) => (i < t.from || !a ? n : n + a * grown(b.market, i)), 0) - t.value
      const yearly = (x: number) => x ** (12 / own.months) - 1
      if (mine < market && behind > total * 0.004) out.push({ f: { kind: 'asleep', key: t.key, rate: yearly(mine), market: yearly(market), behind }, weight: 0.4 + (behind / total) * 12 })
    }
    if (own.swing !== null && own.risk > t.share * 1.45 && own.risk > 0.05) out.push({ f: { kind: 'heavy', key: t.key, share: t.share, risk: own.risk }, weight: 0.3 + (own.risk - t.share) * 6 })
    if (own.below > 0.2 && t.asset === 'shares') out.push({ f: { kind: 'fallen', key: t.key, below: own.below, high: t.prices.indexOf(own.high) }, weight: 0.3 + own.below * Math.min(1, t.share * 25) })
    if (falls.length >= 5) {
      const both = falls.filter((i) => t.rates[i] !== null)
      const up = both.filter((i) => t.rates[i]! > 0).length
      if (both.length >= 5 && up / both.length >= 0.6 && (own.swing ?? 0) > STILL) out.push({ f: { kind: 'shield', key: t.key, up, of: both.length }, weight: 0.35 + (up / both.length) * Math.min(0.6, t.share * 6) })
    }
    let run = 0
    for (let i = t.to; i > t.from && (t.rates[i] ?? 0) > 0; i--) run++
    if (run >= 5 && (own.swing ?? 0) > 0.02) out.push({ f: { kind: 'streak', key: t.key, months: run, rate: grown(t.rates, t.to - run) - 1 }, weight: 0.2 + run * 0.04 })
  }
  const funds = held.filter((t) => t.asset === 'equity' && t.share > 0.02)
  for (const [i, t] of funds.entries()) for (const o of funds.slice(i + 1)) {
    const r = together(t.rates, o.rates)
    if (r === null || r < 0.93) continue
    const [x, y] = shared(t.rates, o.rates)
    out.push({ f: { kind: 'twins', key: t.key, other: o.key, same: x.filter((v, k) => v > 0 === y[k] > 0).length, of: x.length, share: t.share + o.share }, weight: 0.5 + (t.share + o.share) * r })
  }
  const top = purchases.filter((x) => x.paid > total * 0.001 && x.times > 1.3).sort((x, y) => y.now - y.paid - (x.now - x.paid))[0]
  if (top) out.push({ f: { kind: 'bought', key: top.key, purchase: top }, weight: 0.45 + Math.min(0.5, (top.times - 1) / 6) })

  // One for each holding, and one of each kind before any kind comes twice: a page that repeats itself is not read.
  const ranked = out.sort((x, y) => y.weight - x.weight).map((x) => x.f)
  const picked: Finding[] = []
  for (const twice of [false, true]) for (const f of ranked) {
    if (picked.length < 6 && !picked.some((x) => x.key === f.key || (!twice && x.kind === f.kind))) picked.push(f)
  }
  return picked
}
