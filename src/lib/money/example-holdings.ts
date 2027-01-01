// Four years of made-up holdings for the example, one statement a month. Every
// name, code, price and amount is invented. It holds one of each thing the
// portfolio page has to cope with: a share split, a holding sold, a month
// without a statement, a month without a purchase, a fall and its recovery.

import { addDays, addMonths, monthOf } from './dates'
import type { InsideData } from './inside'
import type { Trade } from './trades'
import type { Holding, HoldingsInfo } from './types'

export const EXAMPLE_MONTHS = 47

export interface Made {
  isin: string
  name: string
  kind: Holding['kind']
  /** Price at the start, growth a month, how much of the market's own swing it takes, and its own. */
  price: number
  drift: number
  market: number
  own: number
  units: number
  /** Rupees bought each month, from which month to which. */
  monthly?: [rupees: number, from: number, to: number][]
  /** Units bought or sold at once, by month. */
  once?: Record<number, number>
  split?: { at: number; by: number; isin: string }
  /** Moves shared with others of its kind, and how much of them it takes. */
  with?: [theme: 'gold' | 'tech' | 'heavy', much: number]
  /** A month's own shock, on top of everything else. */
  news?: Record<number, number>
}

const MADE: Made[] = [
  { isin: 'INF000EX0001', name: 'Example Nifty 50 Index Fund Direct Growth', kind: 'fund', price: 118, drift: 0.0105, market: 1, own: 0.002, units: 1150, monthly: [[7500, 1, 24], [12500, 25, 46]] },
  { isin: 'INF000EX0002', name: 'Example Flexi Cap Fund Direct Growth', kind: 'fund', price: 52, drift: 0.0125, market: 0.95, own: 0.008, units: 2300, monthly: [[5000, 1, 24], [7500, 25, 46]] },
  { isin: 'INF000EX0006', name: 'Example Small Cap Fund Regular Growth', kind: 'fund', price: 96, drift: 0.0145, market: 1.45, own: 0.02, units: 420, monthly: [[2500, 6, 46]] },
  { isin: 'INF000EX0007', name: 'Example Tax Saver Fund Regular Growth', kind: 'fund', price: 71, drift: 0.0085, market: 1.02, own: 0.007, units: 980 },
  { isin: 'INF000EX0008', name: 'Example Balanced Advantage Fund Direct Growth', kind: 'fund', price: 34, drift: 0.0085, market: 0.5, own: 0.003, units: 1600 },
  { isin: 'INF000EX0009', name: 'Example Short Term Debt Fund Direct Growth', kind: 'fund', price: 27, drift: 0.0058, market: 0.02, own: 0.001, units: 3100, monthly: [[2500, 12, 46]] },
  { isin: 'INF000EX0010', name: 'Example Liquid Fund Direct Growth', kind: 'fund', price: 3410, drift: 0.0054, market: 0, own: 0.0002, units: 14, once: { 22: 9, 38: -8 } },
  { isin: 'INF000EX0005', name: 'Example Gold Fund Direct Growth', kind: 'fund', price: 21, drift: 0.0165, market: -0.3, own: 0.002, units: 1500, once: { 15: 900 }, with: ['gold', 1] },
  { isin: 'IN0000EX0091', name: 'Example Gold Bond 2029', kind: 'gold', price: 5611, drift: 0.0165, market: -0.3, own: 0.004, units: 12, with: ['gold', 1.05] },
  { isin: 'INE00EX07013', name: 'Example Housing Finance Bond 2028', kind: 'bond', price: 1000, drift: 0.0004, market: 0, own: 0.003, units: 60, once: { 9: 40 } },
  { isin: 'INE00EA01010', name: 'Example Industries', kind: 'share', price: 2480, drift: 0.009, market: 1.05, own: 0.05, units: 28, once: { 10: 14, 27: 10 } },
  { isin: 'INE00EB01019', name: 'Example Bank', kind: 'share', price: 1590, drift: -0.004, market: 1.1, own: 0.05, units: 34, once: { 4: 20, 19: 16 } },
  { isin: 'INE00EC01018', name: 'Example Software', kind: 'share', price: 3300, drift: 0.006, market: 0.7, own: 0.03, units: 15, once: { 16: 10 }, news: { 26: -0.17 }, with: ['tech', 1] },
  { isin: 'INE00ED01017', name: 'Example Motors', kind: 'share', price: 4120, drift: 0.022, market: 1.25, own: 0.07, units: 9, once: { 13: 5 }, split: { at: 21, by: 5, isin: 'INE00ED01025' }, news: { 9: 0.21 } },
  { isin: 'INE00EE01016', name: 'Example Power', kind: 'share', price: 212, drift: 0.034, market: 1.4, own: 0.045, units: 180, once: { 34: -90 }, news: { 29: 0.24, 37: -0.19, 38: -0.14 }, with: ['heavy', 1] },
  { isin: 'INE00EF01015', name: 'Example Paints', kind: 'share', price: 3010, drift: -0.012, market: 0.7, own: 0.045, units: 12, once: { 30: -12 } },
  { isin: 'INE00EH01011', name: 'Example Jewellers', kind: 'share', price: 2510, drift: 0.021, market: 0.9, own: 0.06, units: 11, once: { 6: 6, 20: 8 } },
  { isin: 'INE00EI01019', name: 'Example Foods', kind: 'share', price: 1180, drift: 0.007, market: 0.35, own: 0.035, units: 26, once: { 25: 12 } },
  { isin: 'INE00EJ01017', name: 'Example Shipyard', kind: 'share', price: 640, drift: 0.03, market: 1.5, own: 0.05, units: 0, once: { 14: 60, 28: 30 }, news: { 17: 0.33, 20: 0.27, 33: -0.26 }, with: ['heavy', 1.2] },
  { isin: 'INE00EK01014', name: 'Example Chips', kind: 'share', price: 905, drift: -0.014, market: 1.3, own: 0.045, units: 0, once: { 30: 45, 35: 25 }, news: { 36: -0.22 }, with: ['tech', 1.7] },
  { isin: 'INE00EL01012', name: 'Example Telecom', kind: 'share', price: 1420, drift: 0.017, market: 0.6, own: 0.05, units: 0, once: { 40: 22 } },
  { isin: 'INE00EG25016', name: 'Example Office Parks REIT', kind: 'share', price: 310, drift: 0.006, market: 0.3, own: 0.018, units: 0, once: { 13: 140 } },
]

/** Months the market fell, and by how much, on top of its usual noise. */
const FALLS: Record<number, number> = { 11: -0.035, 21: -0.05, 24: -0.045, 25: -0.075, 38: -0.055 }
/** No purchases these months. */
const PAUSED = new Set([8, 17, 31])
/** No statement came. */
const LOST = 12

/** Small, repeatable random numbers near a normal curve. */
function noise(seed: number): () => number {
  let a = seed
  const flat = () => {
    a = (a * 48271) % 2147483647
    return a / 2147483647
  }
  return () => flat() + flat() + flat() + flat() + flat() + flat() - 3
}

const monthEnd = (month: string): string => addDays(`${addMonths(month, 1)}-01`, -1)

/** The market's own path, which the example's index fund follows: one price a month. */
function market(): number[] {
  const roll = noise(77)
  return Array.from({ length: EXAMPLE_MONTHS }, (_, i) => (i ? roll() * 0.034 + (FALLS[i] ?? 0.004) : 0))
}

/** What holdings of one kind share, besides the market: gold's price, a good year for software. */
function themes(): Record<'gold' | 'tech' | 'heavy', number[]> {
  const path = (seed: number, size: number) => {
    const roll = noise(seed)
    return Array.from({ length: EXAMPLE_MONTHS }, () => roll() * size)
  }
  return { gold: path(5077, 0.045), tech: path(6113, 0.065), heavy: path(7019, 0.075) }
}

/** A made-up index fund's month-end prices, to set the example against. */
export function exampleIndex(today: string): Record<string, number> {
  const last = addMonths(monthOf(today), -1)
  let price = 100
  return Object.fromEntries(market().map((m, i) => [addMonths(last, i - EXAMPLE_MONTHS + 1), (price *= i ? 1 + 0.0098 + m : 1)]))
}

/** The bonds have no purchases on file, as happens with anything moved in from elsewhere. */
const UNFILED = new Set(['IN0000EX0091', 'INE00EX07013'])

/** `made`: what is held. `source`: whose statement says so. `unfiled`: codes with no purchases on file. */
export function exampleHoldings(today: string, made: Made[] = MADE, source: HoldingsInfo['source'] = 'nsdl', unfiled = UNFILED): { holdings: HoldingsInfo[]; trades: Trade[] } {
  const last = addMonths(monthOf(today), -1)
  const months = Array.from({ length: EXAMPLE_MONTHS }, (_, i) => addMonths(last, i - EXAMPLE_MONTHS + 1))
  const moves = market()
  const shared = themes()
  const lists: Holding[][] = months.map(() => [])
  const trades: Trade[] = []
  made.forEach((made, n) => {
    const roll = noise(1009 + n * 37)
    let { price, units, isin } = made
    const trade = (date: string, n: number, at: number) => {
      if (unfiled.has(made.isin) || !n) return
      trades.push({ id: `${isin} ${date}`, isin, date, units: n, amount: Math.round(n * Math.round(at * 100)), from: made.kind === 'fund' ? 'statement' : 'broker' })
    }
    const before = 8 + ((n * 7) % 23)
    trade(`${addMonths(months[0], -before)}-07`, units, price / (1 + made.drift) ** before)
    months.forEach((month, i) => {
      if (i) price *= 1 + made.drift + made.market * moves[i] + made.own * roll() + (made.with ? shared[made.with[0]][i] * made.with[1] : 0) + (made.news?.[i] ?? 0)
      if (made.split?.at === i) {
        price /= made.split.by
        units *= made.split.by
        isin = made.split.isin
      }
      const step = made.monthly?.find(([, from, to]) => i >= from && i <= to)
      const bought = (step && !PAUSED.has(i) ? Math.round((step[0] / price) * 1000) / 1000 : 0) + (made.once?.[i] ?? 0)
      units += bought
      trade(`${month}-07`, bought, price)
      units = Math.round(units * 1000) / 1000
      if (units > 0) lists[i].push({ isin, name: made.name, kind: made.kind, units, value: Math.round(units * Math.round(price * 100)) })
    })
  })
  const holdings = lists.flatMap((items, i): HoldingsInfo[] => {
    if (i === LOST) return []
    items.sort((a, b) => b.value - a.value)
    return [{ source, asOf: monthEnd(months[i]), items, printed: items.reduce((n, h) => n + h.value, 0) }]
  })
  return { holdings, trades: trades.sort((a, b) => a.date.localeCompare(b.date)) }
}

export type Firm = [name: string, sector: string, size: 'large' | 'mid' | 'small']
const COMPANIES: Firm[] = [
  ['Example Industries', 'Oil and gas', 'large'], ['Example Bank', 'Banks and finance', 'large'], ['Example Software', 'IT services', 'large'], ['Example Motors', 'Cars and parts', 'large'], ['Example Power', 'Power', 'mid'],
  ['Example Second Bank', 'Banks and finance', 'large'], ['Example Telecom', 'Telecom', 'large'], ['Example Foods', 'Everyday goods', 'large'], ['Example Pharma', 'Health', 'large'], ['Example Engineering', 'Building and engineering', 'large'],
  ['Example Lending', 'Banks and finance', 'large'], ['Example Consulting', 'IT services', 'large'], ['Example Hotels', 'Travel and leisure', 'mid'], ['Example Hospitals', 'Health', 'mid'], ['Example Tyres', 'Cars and parts', 'mid'],
  ['Example Cables', 'Building and engineering', 'mid'], ['Example Chemicals', 'Chemicals', 'small'], ['Example Castings', 'Building and engineering', 'small'], ['Example Micro Lending', 'Banks and finance', 'small'], ['Example Labs', 'Health', 'small'],
  ['Example Jewellers', 'Shops and jewellery', 'large'], ['Example Shipyard', 'Building and engineering', 'mid'], ['Example Chips', 'Electronics', 'small'],
]
/** The companies held directly, by their place in the list above. */
const OWN_CODES: Record<number, string> = { 0: 'INE00EA01010', 1: 'INE00EB01019', 2: 'INE00EC01018', 3: 'INE00ED01025', 4: 'INE00EE01016', 6: 'INE00EL01012', 7: 'INE00EI01019', 20: 'INE00EH01011', 21: 'INE00EJ01017', 22: 'INE00EK01014' }

/** What is inside the example's funds. */
export function exampleInside(today: string): InsideData {
  const code = (i: number) => OWN_CODES[i] ?? `INE0${String(i).padStart(2, '0')}X01010`
  const asOf = monthEnd(addMonths(monthOf(today), -1))
  // Weights by company, in tenths of a percent; what is left is cash.
  const fund = (weights: Record<number, number>) => ({ asOf, companies: Object.entries(weights).map(([i, w]) => ({ isin: code(Number(i)), share: w / 1000 })) })
  return {
    companies: Object.fromEntries(COMPANIES.map(([name, sector, size], i) => [code(i), { name, sector, size }])),
    funds: {
      INF000EX0001: fund({ 0: 132, 1: 128, 2: 88, 3: 61, 5: 118, 6: 72, 7: 64, 8: 58, 9: 81, 10: 96, 11: 94 }),
      INF000EX0002: fund({ 0: 74, 1: 96, 2: 52, 3: 48, 4: 41, 5: 88, 7: 57, 8: 62, 9: 69, 10: 71, 12: 58, 13: 64, 14: 46, 15: 72, 16: 39 }),
      INF000EX0006: fund({ 12: 61, 14: 72, 15: 88, 16: 146, 17: 158, 18: 164, 19: 151, 13: 82 }),
      INF000EX0007: fund({ 0: 92, 1: 104, 2: 77, 5: 98, 6: 66, 8: 71, 9: 84, 10: 82, 11: 79, 13: 68, 15: 74, 4: 48 }),
    },
  }
}
