// Four years of made-up holdings for the example, one statement a month. Every
// name, code, price and amount is invented. It holds one of each thing the
// portfolio page has to cope with: a share split, a holding sold, a month
// without a statement, a month without a purchase, a fall and its recovery.

import { addDays, addMonths, monthOf } from './dates'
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

export function exampleHoldings(today: string): HoldingsInfo[] {
  const last = addMonths(monthOf(today), -1)
  const months = Array.from({ length: EXAMPLE_MONTHS }, (_, i) => addMonths(last, i - EXAMPLE_MONTHS + 1))
  const moves = market()
  const lists: Holding[][] = months.map(() => [])
  MADE.forEach((made, n) => {
    const roll = noise(1009 + n * 37)
    let { price, units, isin } = made
    months.forEach((_, i) => {
      if (i) price *= 1 + made.drift + made.market * moves[i] + made.own * roll()
      if (made.split?.at === i) {
        price /= made.split.by
        units *= made.split.by
        isin = made.split.isin
      }
      const step = made.monthly?.find(([, from, to]) => i >= from && i <= to)
      if (step && !PAUSED.has(i)) units += Math.round((step[0] / price) * 1000) / 1000
      units += made.once?.[i] ?? 0
      units = Math.round(units * 1000) / 1000
      if (units > 0) lists[i].push({ isin, name: made.name, kind: made.kind, units, value: Math.round(units * Math.round(price * 100)) })
    })
  })
  return lists.flatMap((items, i): HoldingsInfo[] => {
    if (i === LOST) return []
    items.sort((a, b) => b.value - a.value)
    return [{ source: 'nsdl', asOf: monthEnd(months[i]), items, printed: items.reduce((n, h) => n + h.value, 0) }]
  })
}
