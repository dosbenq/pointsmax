// Purchases and sales, from a fund house's detailed statement or a broker's
// trade file: what was really paid, the return since the first purchase, and
// the tax a sale today would bring. Pure; amounts are paise.

import { lineText, type Line } from './lines'
import { addDays, parseDate } from './dates'
import { assetOf, yearlyRate, LEAST_YEARS, type Portfolio, type Position } from './portfolio'

export interface Trade {
  /** Stable, so a file read twice adds nothing. */
  id: string
  isin: string
  date: string
  /** Above zero bought, below zero sold. */
  units: number
  /** Paise paid (above zero) or received (below zero). */
  amount: number
  from: 'statement' | 'broker'
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

const ISIN = /\bIN[EF09][0-9A-Z]{8}\d\b/
const FIGURE = /\(?-?[\d,]+\.\d+\)?/g
const figure = (t: string): number => (/^\(|-/.test(t) ? -1 : 1) * Number(t.replace(/[(),-]/g, ''))
const DATED = /^(\d{1,2}-[A-Za-z]{3}-\d{4})\s+(.*)$/

/** The dated rows of a CAMS or KFintech detailed statement: amount, units, price, balance. */
export function readFundTrades(lines: Line[]): Trade[] {
  const text = lines.map(lineText)
  if (!text.some((t) => /closing unit balance/i.test(t))) return []
  const trades: Trade[] = []
  const count = new Map<string, number>()
  let isin: string | null = null
  for (const t of text) {
    const code = t.match(ISIN)?.[0]
    if (code) isin = code
    const row = t.match(DATED)
    if (!row || !isin) continue
    const date = parseDate(row[1])
    const figures = (row[2].match(FIGURE) ?? []).map(figure)
    // Tax and stamp duty rows carry one figure; a trade carries four.
    if (!date || figures.length < 4) continue
    const [amount, units, price] = figures.slice(-4)
    if (!units || Math.abs(Math.abs(units * price) - Math.abs(amount)) > Math.max(2, Math.abs(amount) * 0.01)) continue
    const sign = units < 0 ? -1 : 1
    const base = `${isin} ${date} ${units}`
    const n = (count.get(base) ?? 0) + 1
    count.set(base, n)
    trades.push({ id: `${base} ${n}`, isin, date, units, amount: sign * Math.round(Math.abs(amount) * 100), from: 'statement' })
  }
  return trades
}

/** One line of a CSV, with quotes. */
function cells(line: string): string[] {
  const out: string[] = []
  for (const m of line.matchAll(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)) {
    out.push(m[1].startsWith('"') ? m[1].slice(1, -1).replace(/""/g, '"') : m[1])
    if (!m[2]) break
  }
  return out.map((c) => c.trim())
}

const COLUMNS = {
  isin: /^isin( code)?$/i,
  date: /^(trade[_ ]date|date|order execution time|execution date and time)$/i,
  way: /^(trade[_ ]type|type|buy\/sell|transaction type)$/i,
  units: /^(quantity|qty|units)$/i,
  price: /^(price|trade price|avg\.? price|average price|rate)$/i,
  id: /^trade[_ ]id$/i,
}

/** A broker's trade file (Zerodha's tradebook, and others with the same columns). Null when it is something else. */
export function readTradeFile(text: string): Trade[] | null {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  const head = lines.findIndex((l) => cells(l).some((c) => COLUMNS.isin.test(c)))
  if (head < 0) return null
  const names = cells(lines[head])
  const at = Object.fromEntries(Object.entries(COLUMNS).map(([k, p]) => [k, names.findIndex((c) => p.test(c))])) as Record<keyof typeof COLUMNS, number>
  if ([at.isin, at.date, at.way, at.units, at.price].some((i) => i < 0)) return null
  const count = new Map<string, number>()
  return lines.slice(head + 1).flatMap((l) => {
    const c = cells(l)
    const isin = c[at.isin]?.match(ISIN)?.[0]
    const day = c[at.date] ?? ''
    const date = /^\d{4}-\d{2}-\d{2}/.test(day) ? day.slice(0, 10) : parseDate(day)
    const [units, price] = [figure(c[at.units] ?? ''), figure(c[at.price] ?? '')]
    const sell = /^s/i.test(c[at.way] ?? '')
    if (!isin || !date || !(units > 0) || !(price > 0) || !/^[bs]/i.test(c[at.way])) return []
    const base = `${isin} ${date} ${sell ? 's' : 'b'} ${(at.id >= 0 && c[at.id]) || `${units} ${price}`}`
    const n = (count.get(base) ?? 0) + 1
    count.set(base, n)
    return [{ id: `${base} ${n}`, isin, date, units: sell ? -units : units, amount: (sell ? -1 : 1) * Math.round(units * price * 100), from: 'broker' as const }]
  })
}

// ---------------------------------------------------------------------------
// Cost, and what it has made
// ---------------------------------------------------------------------------

export interface Lot {
  date: string
  units: number
  cost: number
}

export interface Known {
  key: string
  cost: number
  value: number
  /** Only the broker's total is known: no days, so no return a year and no length held. */
  undated?: boolean
  /** Gains already taken on units sold. */
  taken: number
  first: string
  rate: number | null
  lots: Lot[]
  /** Sales, matched to the oldest units first as the tax rules do. */
  sales: { bought: string; sold: string; gain: number }[]
}

/** A position's lots, oldest sold first. Null when the trades do not add up to the units held: a part of the story is missing. */
export function lotsOf(p: Position, trades: Trade[], asOf: string): Known | null {
  const own = trades.filter((t) => p.isins.includes(t.isin) && t.date <= asOf).sort((a, b) => a.date.localeCompare(b.date) || b.units - a.units)
  if (!own.length) return null
  const lots: Lot[] = []
  const sales: Known['sales'] = []
  const splits = [...p.splits]
  const split = (before: string) => {
    while (splits.length && splits[0].asOf <= before) {
      const { by } = splits.shift()!
      for (const l of lots) l.units *= by
    }
  }
  for (const t of own) {
    split(t.date)
    if (t.units > 0) {
      lots.push({ date: t.date, units: t.units, cost: t.amount })
      continue
    }
    let left = -t.units
    const each = -t.amount / left
    while (left > 1e-6) {
      const lot = lots[0]
      if (!lot) return null
      const n = Math.min(left, lot.units)
      const cost = (lot.cost * n) / lot.units
      sales.push({ bought: lot.date, sold: t.date, gain: Math.round(each * n - cost) })
      lot.units -= n
      lot.cost -= cost
      left -= n
      if (lot.units < 1e-6) lots.shift()
    }
  }
  split('9999')
  const units = lots.reduce((n, l) => n + l.units, 0)
  if (Math.abs(units - p.units) > Math.max(0.01, p.units * 0.005)) return null
  const long = Date.parse(asOf) - Date.parse(own[0].date) >= LEAST_YEARS * 365 * 86_400_000
  return {
    key: p.key,
    cost: Math.round(lots.reduce((n, l) => n + l.cost, 0)),
    value: p.value,
    taken: sales.reduce((n, s) => n + s.gain, 0),
    first: own[0].date,
    rate: long ? yearlyRate(own.map((t) => ({ on: t.date, amount: t.amount })), { on: asOf, amount: p.value }) : null,
    lots,
    sales,
  }
}

export interface Lifetime {
  known: Map<string, Known>
  cost: number
  value: number
  /** On what is still held, and already taken. */
  gain: number
  rate: number | null
  first: string
  /** Held, but with no purchases on file, or not all of them. */
  unknown: Position[]
}

/** Everything whose purchases are fully on file. */
export function lifetime(p: Portfolio, trades: Trade[]): Lifetime | null {
  const asOf = p.points.at(-1)!.asOf
  const known = new Map<string, Known>()
  for (const x of p.positions) {
    const k = lotsOf(x, trades, asOf)
    if (k) known.set(x.key, k)
    else if (x.cost !== undefined) known.set(x.key, { key: x.key, cost: x.cost, value: x.value, undated: true, taken: 0, first: '', rate: null, lots: [], sales: [] })
  }
  if (!known.size) return null
  const all = [...known.values()]
  const codes = new Set(p.positions.filter((x) => known.has(x.key)).flatMap((x) => x.isins))
  const [cost, value] = [all.reduce((n, k) => n + k.cost, 0), all.reduce((n, k) => n + k.value, 0)]
  const first = all.map((k) => k.first).filter(Boolean).sort()[0] ?? ''
  // A return over some of it would pass for the return on all of it.
  const long = first && !all.some((k) => k.undated) && Date.parse(asOf) - Date.parse(first) >= LEAST_YEARS * 365 * 86_400_000
  return {
    known,
    cost,
    value,
    gain: value - cost + all.reduce((n, k) => n + k.taken, 0),
    rate: long ? yearlyRate(trades.filter((t) => codes.has(t.isin) && t.date <= asOf).map((t) => ({ on: t.date, amount: t.amount })), { on: asOf, amount: value }) : null,
    first,
    unknown: p.positions.filter((x) => !known.has(x.key)),
  }
}

// ---------------------------------------------------------------------------
// Tax if it were all sold today
// ---------------------------------------------------------------------------

/**
 * Shares, equity funds and business trusts sold on an exchange, tax year
 * 2026-27: 12.5% on long-term gains above Rs 1,25,000 a year (Income-tax Act
 * 2025, section 198), 20% on short-term ones (section 196), long-term meaning
 * more than 12 months. Checked 24 December 2026 at incometaxindia.gov.in.
 */
export const TAX = { long: 0.125, free: 125_000_00, short: 0.2, checked: '2026-12-24' } as const

export interface TaxToday {
  longGain: number
  shortGain: number
  /** What is left of the yearly free amount after sales already made. */
  free: number
  tax: number
  /** Gains taxed in other ways (debt, gold and mixed funds, bonds): named, not worked out. */
  other: { name: string; gain: number }[]
  unknown: number
  /** Units that turn long-term within 60 days, and the day the first do. */
  soon: { gain: number; on: string } | null
}

/** Funds of foreign shares, and funds of funds, are not taxed as Indian equity. */
const ABROAD = /international|global|overseas|world|nasdaq|s&p|\bu\.?s\.? |china|japan|fund of funds?|\bfof\b/i

const taxYearStart = (day: string): string => `${Number(day.slice(0, 4)) - (day.slice(5) < '04-01' ? 1 : 0)}-04-01`
const yearAfter = (day: string): string => (day.slice(5) === '02-29' ? `${Number(day.slice(0, 4)) + 1}-03-01` : `${Number(day.slice(0, 4)) + 1}${day.slice(4)}`)

export function taxToday(p: Portfolio, l: Lifetime, today: string): TaxToday {
  let [long, short, longDone, shortDone, soonGain] = [0, 0, 0, 0, 0]
  let soonOn: string | null = null
  const other: TaxToday['other'] = []
  const start = taxYearStart(today)
  for (const x of p.positions) {
    const k = l.known.get(x.key)
    if (!k) continue
    const equity = (x.asset === 'equity' && !ABROAD.test(x.name)) || x.asset === 'shares' || (x.asset === 'other' && assetOf({ kind: 'share', name: x.name }) === 'other')
    if (!equity) {
      other.push({ name: x.name, gain: k.value - k.cost })
      continue
    }
    const each = k.value / x.units
    for (const lot of k.lots) {
      const gain = Math.round(each * lot.units - lot.cost)
      const longFrom = addDays(yearAfter(lot.date), 1)
      if (today >= longFrom) long += gain
      else {
        short += gain
        if (gain > 0 && longFrom <= addDays(today, 60)) {
          soonGain += gain
          if (!soonOn || longFrom < soonOn) soonOn = longFrom
        }
      }
    }
    for (const s of k.sales) if (s.sold >= start) {
      if (s.sold > yearAfter(s.bought)) longDone += s.gain
      else shortDone += s.gain
    }
  }
  const taxOf = (lg: number, sg: number) => {
    // A short-term loss can be set against either kind of gain; a long-term one only against long-term.
    const longLeft = lg + Math.min(0, sg)
    return Math.round(Math.max(0, longLeft - TAX.free) * TAX.long + Math.max(0, sg) * TAX.short)
  }
  return {
    longGain: long,
    shortGain: short,
    free: Math.max(0, TAX.free - Math.max(0, longDone)),
    tax: taxOf(long + longDone, short + shortDone) - taxOf(longDone, shortDone),
    other,
    unknown: l.unknown.length,
    soon: soonOn ? { gain: soonGain, on: soonOn } : null,
  }
}
