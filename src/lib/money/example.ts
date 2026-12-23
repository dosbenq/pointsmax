// A made-up year of money, for "See an example" and the tests. Every name,
// number and account here is invented; the wording follows how Indian banks
// print each kind of payment, so the example goes through the same code as a
// real statement. The same months give the same year every time.

import { addDays, addMonths, monthOf, weekday } from './dates'
import { addRead, EMPTY_MONEY, type MoneyState } from './money-state'
import type { ReadStatement, Txn } from './types'

type Shop = [text: string, from: number, to: number]

const EVERYDAY: Shop[] = [
  ['UPI-SWIGGY-SWIGGY@EXAMPLE', 180, 640],
  ['UPI-SWIGGY-SWIGGY@EXAMPLE', 180, 640],
  ['UPI-ZOMATO-ZOMATO@EXAMPLE', 220, 720],
  ['UPI-BLINKIT-BLINKIT@EXAMPLE', 140, 900],
  ['UPI-BLINKIT-BLINKIT@EXAMPLE', 140, 900],
  ['UPI-UBER INDIA-UBER@EXAMPLE', 90, 480],
  ['UPI-UBER INDIA-UBER@EXAMPLE', 90, 480],
  ['UPI-NAMMA YATRI-YATRI@EXAMPLE', 60, 260],
  ['UPI-THIRD WAVE COFFEE-TWC@EXAMPLE', 220, 460],
  ['UPI-ROHAN MEHTA-ROHAN@EXAMPLE', 200, 1500],
  ['UPI-FRESH KIRANA STORE-KIRANA@EXAMPLE', 60, 380],
]
const WEEKEND: Shop[] = [
  ['UPI-BOOKMYSHOW-BMS@EXAMPLE', 500, 1400],
  ['UPI-BIGBASKET-BB@EXAMPLE', 900, 2600],
  ['POS 400000XXXXXX0001 TOIT BREWPUB', 1400, 3200],
  ['UPI-AMAZON-AMAZON@EXAMPLE', 400, 4200],
  ['UPI-MYNTRA-MYNTRA@EXAMPLE', 900, 3600],
]
/** Months back from the last one, first day, days, what the bank printed and the usual spend. */
const TRIPS: { back: number; day: number; days: number; before: Shop; shops: Shop[] }[] = [
  { back: 8, day: 14, days: 5, before: ['UPI-INDIGO-INDIGO@EXAMPLE', 18400, 18400], shops: [['POS 400000XXXXXX0001 LAU PA SAT SINGAPORE', 700, 1800], ['POS 400000XXXXXX0001 MRT SINGAPORE', 200, 600], ['POS 400000XXXXXX0001 GARDENS BAY SINGAPORE', 1800, 3400]] },
  { back: 2, day: 9, days: 6, before: ['UPI-AIR INDIA-AIRINDIA@EXAMPLE', 24600, 24600], shops: [['POS 400000XXXXXX0001 7-ELEVEN BANGKOK', 200, 700], ['POS 400000XXXXXX0001 JAY FAI BANGKOK', 1500, 3800], ['POS 400000XXXXXX0001 SIAM CENTER BANGKOK', 1800, 5200]] },
]

/** Small, repeatable random numbers (mulberry32). */
function dice(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Twelve whole months ending with the one before `today`. */
export function exampleMoney(today: string): MoneyState {
  const roll = dice(20)
  const last = addMonths(monthOf(today), -1)
  const months = Array.from({ length: 12 }, (_, i) => addMonths(last, i - 11))
  const main: [string, string, number][] = []
  const second: [string, string, number][] = []
  const between = (from: number, to: number) => Math.round(from + (to - from) * roll())
  const pick = (list: Shop[]) => list[Math.floor(roll() * list.length)]

  months.forEach((m, i) => {
    const back = 11 - i
    const on = (day: number) => `${m}-${String(day).padStart(2, '0')}`
    const add = (day: number, text: string, rupees: number) => main.push([on(day), text, rupees])
    add(1, 'NEFT CR-EXAMPLE STUDIOS PVT LTD-SALARY', back > 7 ? 142000 : 158000)
    add(2, 'UPI-FLAT RENT-HOME@EXAMPLE', -46000)
    add(3, 'IMPS-TO SECOND ACCOUNT', -30000)
    add(5, 'UPI-CULT.FIT-CULT@EXAMPLE', -1450)
    add(6, 'ACH D-BESCOM ELECTRICITY', -between(1100, 2600))
    add(8, 'ME DC SI 400000XXXXXX0001 NETFLIX', back > 0 ? -499 : -649)
    add(9, 'ME DC SI 400000XXXXXX0001 SPOTIFY', -139)
    add(11, 'UPI-AIRTEL-AIRTEL@EXAMPLE', -between(840, 990))
    if (back % 3 === 2) add(28, 'CREDIT INTEREST CAPITALISED', between(900, 1500))
    second.push([on(4), 'IMPS/FROM MY MAIN ACCOUNT', 30000], [on(7), 'ACH-DR-INDIAN CLEARING CORP', -25000])

    const trip = TRIPS.find((t) => t.back === back)
    if (trip) add(3, trip.before[0], -trip.before[1])
    const end = Number(addDays(`${addMonths(m, 1)}-01`, -1).slice(8))
    // Two good runs in the year, so the calendar has a story: early on and right now.
    const careful = back <= 1 || back === 6
    for (let d = 1; d <= end; d++) {
      const away = trip && d >= trip.day && d < trip.day + trip.days
      if (away) {
        for (let n = 0; n < 2; n++) {
          const [text, from, to] = pick(trip.shops)
          add(d, text, -between(from, to))
        }
        continue
      }
      const weekend = weekday(on(d)) >= 5
      const times = roll() < (careful ? 0.34 : 0.22) ? 0 : 1 + Math.floor(roll() * (weekend ? 3 : 2))
      for (let n = 0; n < times; n++) {
        const [text, from, to] = weekend && roll() < (careful ? 0.16 : 0.4) ? pick(WEEKEND) : pick(EVERYDAY)
        add(d, text, -between(from, careful ? Math.min(to, from + 420) : to))
      }
    }
  })

  const statements = (id: string, source: 'hdfc' | 'axis', last4: string, opening: number, all: [string, string, number][]): ReadStatement[] => {
    let balance = opening * 100
    return months.map((m) => {
      const rows = all.filter(([d]) => monthOf(d) === m).sort((a, b) => a[0].localeCompare(b[0]))
      const txns = rows.map(([date, text, rupees], n): Txn => {
        balance += rupees * 100
        return { id: `${id}:${m}:${n}`, account: id, date, text, amount: rupees * 100, balance }
      })
      return { kind: 'account', account: { id, source, last4 }, info: { id: `${id}:${m}`, account: id, from: `${m}-01`, to: addDays(`${addMonths(m, 1)}-01`, -1), rows: txns.length, adds: true }, txns }
    })
  }
  const holding = (isin: string, name: string, kind: 'fund' | 'share', units: number, rupees: number) => ({ isin, name, kind, units, value: rupees * 100 })
  const state = addRead(EMPTY_MONEY, [
    ...statements('example-1', 'hdfc', '0001', 64000, main),
    ...statements('example-2', 'axis', '0002', 41000, second),
    {
      kind: 'holdings',
      holdings: {
        source: 'nsdl',
        asOf: addDays(`${addMonths(last, 1)}-01`, -1),
        items: [
          holding('INF000EX0001', 'Example Nifty 50 Index Fund', 'fund', 1840.25, 412300),
          holding('INF000EX0002', 'Example Flexi Cap Fund', 'fund', 2210.6, 268900),
          holding('INE000EX0003', 'Example Industries', 'share', 42, 96450),
          holding('INE000EX0004', 'Example Bank', 'share', 60, 71200),
          holding('INF000EX0005', 'Example Gold Fund', 'fund', 310, 38650),
        ],
      },
    },
  ])
  const now = state.worth[0]
  const before = [61, 64, 63, 69, 72, 70, 77, 82, 88, 91, 95].map((share, i, all) => ({ ...now, asOf: addDays(`${addMonths(last, i - all.length + 1)}-01`, -1), total: Math.round((now.total * share) / 10000) * 100 }))
  return { ...state, worth: [...before, now], limit: 1000_00 }
}
