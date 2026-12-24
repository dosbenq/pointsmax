// Four years of made-up holdings for the example, one statement a month. Every
// name, code, price and amount is invented. It holds one of each thing the
// portfolio page has to cope with: a share split, a holding sold, a month
// without a statement, a month without a purchase, a fall and its recovery.

import { addDays, addMonths, monthOf } from './dates'
import type { InsideData } from './inside'
import type { Trade } from './trades'
import type { Holding, HoldingsInfo } from './types'

export const EXAMPLE_MONTHS = 47

interface Made {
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
}

const MADE: Made[] = [
  { isin: 'INF000EX0001', name: 'Example Nifty 50 Index Fund Direct Growth', kind: 'fund', price: 118, drift: 0.0105, market: 1, own: 0.002, units: 1150, monthly: [[7500, 1, 24], [12500, 25, 46]] },
  { isin: 'INF000EX0002', name: 'Example Flexi Cap Fund Direct Growth', kind: 'fund', price: 52, drift: 0.0125, market: 0.95, own: 0.008, units: 2300, monthly: [[5000, 1, 24], [7500, 25, 46]] },
  { isin: 'INF000EX0006', name: 'Example Small Cap Fund Regular Growth', kind: 'fund', price: 96, drift: 0.0145, market: 1.35, own: 0.016, units: 420, monthly: [[2500, 6, 46]] },
  { isin: 'INF000EX0007', name: 'Example Tax Saver Fund Regular Growth', kind: 'fund', price: 71, drift: 0.0085, market: 1.02, own: 0.007, units: 980 },
  { isin: 'INF000EX0008', name: 'Example Balanced Advantage Fund Direct Growth', kind: 'fund', price: 34, drift: 0.0085, market: 0.5, own: 0.003, units: 1600 },
  { isin: 'INF000EX0009', name: 'Example Short Term Debt Fund Direct Growth', kind: 'fund', price: 27, drift: 0.0058, market: 0.02, own: 0.001, units: 3100, monthly: [[2500, 12, 46]] },
  { isin: 'INF000EX0010', name: 'Example Liquid Fund Direct Growth', kind: 'fund', price: 3410, drift: 0.0054, market: 0, own: 0.0002, units: 14, once: { 22: 9, 38: -8 } },
  { isin: 'INF000EX0005', name: 'Example Gold Fund Direct Growth', kind: 'fund', price: 21, drift: 0.0165, market: -0.15, own: 0.022, units: 1500, once: { 15: 900 } },
  { isin: 'IN0000EX0091', name: 'Example Gold Bond 2029', kind: 'gold', price: 5611, drift: 0.0165, market: -0.15, own: 0.022, units: 12 },
  { isin: 'INE00EX07013', name: 'Example Housing Finance Bond 2028', kind: 'bond', price: 1000, drift: 0.0004, market: 0, own: 0.003, units: 60, once: { 9: 40 } },
  { isin: 'INE00EA01010', name: 'Example Industries', kind: 'share', price: 2480, drift: 0.012, market: 1.05, own: 0.04, units: 28, once: { 10: 14, 27: 10 } },
  { isin: 'INE00EB01019', name: 'Example Bank', kind: 'share', price: 1590, drift: 0.0005, market: 1.1, own: 0.035, units: 34, once: { 4: 20, 19: 16 } },
  { isin: 'INE00EC01018', name: 'Example Software', kind: 'share', price: 3300, drift: 0.004, market: 0.8, own: 0.04, units: 15, once: { 16: 10 } },
  { isin: 'INE00ED01017', name: 'Example Motors', kind: 'share', price: 4120, drift: 0.018, market: 1.2, own: 0.05, units: 9, split: { at: 21, by: 5, isin: 'INE00ED01025' } },
  { isin: 'INE00EE01016', name: 'Example Power', kind: 'share', price: 212, drift: 0.021, market: 1.3, own: 0.055, units: 180, once: { 34: -90 } },
  { isin: 'INE00EF01015', name: 'Example Paints', kind: 'share', price: 3010, drift: -0.006, market: 0.7, own: 0.035, units: 12, once: { 30: -12 } },
  { isin: 'INE00EG25016', name: 'Example Office Parks REIT', kind: 'share', price: 310, drift: 0.006, market: 0.3, own: 0.018, units: 0, once: { 13: 140 } },
]

/** Months the market fell, and by how much, on top of its usual noise. */
const FALLS: Record<number, number> = { 21: -0.045, 24: -0.04, 25: -0.055, 38: -0.035 }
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
  return Array.from({ length: EXAMPLE_MONTHS }, (_, i) => (i ? roll() * 0.024 + (FALLS[i] ?? 0.003) : 0))
}

/** A made-up index fund's month-end prices, to set the example against. */
export function exampleIndex(today: string): Record<string, number> {
  const last = addMonths(monthOf(today), -1)
  let price = 100
  return Object.fromEntries(market().map((m, i) => [addMonths(last, i - EXAMPLE_MONTHS + 1), (price *= i ? 1 + 0.0098 + m : 1)]))
}

/** The bonds have no purchases on file, as happens with anything moved in from elsewhere. */
const UNFILED = new Set(['IN0000EX0091', 'INE00EX07013'])

export function exampleHoldings(today: string): { holdings: HoldingsInfo[]; trades: Trade[] } {
  const last = addMonths(monthOf(today), -1)
  const months = Array.from({ length: EXAMPLE_MONTHS }, (_, i) => addMonths(last, i - EXAMPLE_MONTHS + 1))
  const moves = market()
  const lists: Holding[][] = months.map(() => [])
  const trades: Trade[] = []
  MADE.forEach((made, n) => {
    const roll = noise(1009 + n * 37)
    let { price, units, isin } = made
    const trade = (date: string, n: number, at: number) => {
      if (UNFILED.has(made.isin) || !n) return
      trades.push({ id: `${isin} ${date}`, isin, date, units: n, amount: Math.round(n * Math.round(at * 100)), from: made.kind === 'fund' ? 'statement' : 'broker' })
    }
    const before = 8 + ((n * 7) % 23)
    trade(`${addMonths(months[0], -before)}-07`, units, price / (1 + made.drift) ** before)
    months.forEach((month, i) => {
      if (i) price *= 1 + made.drift + made.market * moves[i] + made.own * roll()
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
    return [{ source: 'nsdl', asOf: monthEnd(months[i]), items, printed: items.reduce((n, h) => n + h.value, 0) }]
  })
  return { holdings, trades: trades.sort((a, b) => a.date.localeCompare(b.date)) }
}

const COMPANIES: [string, string, 'large' | 'mid' | 'small'][] = [
  ['Example Industries', 'Oil and gas', 'large'], ['Example Bank', 'Banks and finance', 'large'], ['Example Software', 'IT services', 'large'], ['Example Motors', 'Cars and parts', 'large'], ['Example Power', 'Power', 'mid'],
  ['Example Second Bank', 'Banks and finance', 'large'], ['Example Telecom', 'Telecom', 'large'], ['Example Foods', 'Everyday goods', 'large'], ['Example Pharma', 'Health', 'large'], ['Example Engineering', 'Building and engineering', 'large'],
  ['Example Lending', 'Banks and finance', 'large'], ['Example Consulting', 'IT services', 'large'], ['Example Hotels', 'Travel and leisure', 'mid'], ['Example Hospitals', 'Health', 'mid'], ['Example Tyres', 'Cars and parts', 'mid'],
  ['Example Cables', 'Building and engineering', 'mid'], ['Example Chemicals', 'Chemicals', 'small'], ['Example Castings', 'Building and engineering', 'small'], ['Example Micro Lending', 'Banks and finance', 'small'], ['Example Labs', 'Health', 'small'],
]
const OWN_CODES = ['INE00EA01010', 'INE00EB01019', 'INE00EC01018', 'INE00ED01025', 'INE00EE01016']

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
