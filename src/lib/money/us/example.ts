// A made-up American year, for "See an example" and the tests: a bank account,
// savings, a credit card, a broker. Every name, number and account is
// invented; the wording follows how American statements print each kind of
// payment, so it goes through the same code as a real file.

import { addDays, addMonths, monthOf, weekday } from '../dates'
import { dice } from '../example'
import { exampleHoldings, type Made } from '../example-holdings'
import type { InsideData } from '../inside'
import { addRead, emptyMoney, type MoneyState } from '../money-state'
import { payeeOf } from '../payees'
import type { Typed } from '../quick-add'
import { NO_TRAVEL } from '../trips'
import type { ReadStatement, Txn } from '../types'
import type { UsSourceId } from './sources'

type Shop = [text: string, from: number, to: number]

const EVERYDAY: Shop[] = [
  ['SQ *BLUE DOOR COFFEE BROOKLYN NY', 4, 9],
  ['SQ *BLUE DOOR COFFEE BROOKLYN NY', 4, 9],
  ['TRADER JOE S #552 BROOKLYN NY', 22, 74],
  ['TRADER JOE S #552 BROOKLYN NY', 22, 74],
  ['WHOLEFDS BKN 10999 BROOKLYN NY', 18, 82],
  ['CHIPOTLE 2101 BROOKLYN NY', 12, 19],
  ['SWEETGREEN BROOKLYN NY', 14, 21],
  ['MTA*NYCT PAYGO NEW YORK NY', 3, 6],
  ['MTA*NYCT PAYGO NEW YORK NY', 3, 6],
  ['UBER   *TRIP', 11, 34],
  ['CVS/PHARMACY #0999 BROOKLYN NY', 7, 38],
  ['DOORDASH*THAI CORNER', 24, 46],
]
const WEEKEND: Shop[] = [
  ['TST* THE CORNER TABLE NEW YORK NY', 42, 118],
  ['TARGET 00029991 BROOKLYN NY', 24, 96],
  ['AMAZON.COM*2K4AB1C30', 16, 110],
  ['AMC 1234 ONLINE', 19, 44],
  ['UNIQLO NEW YORK NY', 30, 105],
]
/** Months back from the last one, first day, days, what was booked before, and the usual spend there. */
const TRIPS: { back: number; day: number; days: number; before: Shop[]; shops: Shop[] }[] = [
  { back: 9, day: 12, days: 4, before: [['SOUTHWES 5262199999999', 238, 238], ['AIRBNB * HMEXAMPLE', 412, 412]], shops: [['TST* FRANKLIN YARD BBQ AUSTIN TX', 24, 62], ['SQ *EAST SIDE TACOS AUSTIN TX', 12, 28], ['CONTINENTAL BAR AUSTIN TX', 20, 55]] },
  { back: 3, day: 9, days: 7, before: [['DELTA AIR 0062399999999', 486, 486], ['MARRIOTT RESERVATION', 890, 890]], shops: [['PASTEIS CAFE LISBON', 9, 26], ['MERCADO GRILL LISBON', 22, 78], ['TRAM 28 LISBON', 4, 9]] },
]

/** Twelve whole months ending with the one before `today`. */
export function usExampleMoney(today: string): MoneyState {
  const roll = dice(41)
  const last = addMonths(monthOf(today), -1)
  const months = Array.from({ length: 12 }, (_, i) => addMonths(last, i - 11))
  const bank: [string, string, number][] = []
  const saved: [string, string, number][] = []
  const card: [string, string, number][] = []
  const between = (from: number, to: number) => Math.round((from + (to - from) * roll()) * 100) / 100
  const pick = (list: Shop[]) => list[Math.floor(roll() * list.length)]
  let bill = 912.4

  months.forEach((m, i) => {
    const back = 11 - i
    const on = (day: number) => `${m}-${String(day).padStart(2, '0')}`
    const pay = back > 6 ? 2310.18 : 2486.55
    bank.push([on(1), 'ZELLE PAYMENT TO EXAMPLE PROPERTY MGMT RENT', -1680], [on(4), 'CON ED OF NY INTELL CK', -between(58, 142)], [on(6), 'VERIZON WIRELESS PAYMENTS', -65], [on(15), 'EXAMPLE STUDIOS PAYROLL PPD ID: 999', pay], [on(28), 'EXAMPLE STUDIOS PAYROLL PPD ID: 999', pay], [on(5), 'FID BKG SVC LLC MONEYLINE PPD ID: 999', -500], [on(3), 'ONLINE TRANSFER TO SAV ...0002', -300], [on(18), 'DEPT EDUCATION STUDENT LN PPD ID: 999', -212], [on(12), 'AMEX EPAYMENT ACH PMT', -bill])
    saved.push([on(3), 'ONLINE TRANSFER FROM CHK ...0001', 300], [on(27), 'INTEREST PAID', between(28, 41)])
    card.push([on(12), 'ONLINE PAYMENT - THANK YOU', bill], [on(8), 'NETFLIX.COM', back > 0 ? -17.99 : -19.99], [on(9), 'SPOTIFY USA', -11.99], [on(5), 'PLANET FIT CLUB FEES', -24.99], [on(20), 'GEICO *AUTO', -96])
    const began = card.length

    const trip = TRIPS.find((t) => t.back === back)
    for (const [text, cost] of trip?.before ?? []) card.push([on(2), text, -cost])
    const end = Number(addDays(`${addMonths(m, 1)}-01`, -1).slice(8))
    // Two good runs in the year, so the calendar has a story: early on and right now.
    const careful = back <= 1 || back === 6
    for (let d = 1; d <= end; d++) {
      if (trip && d >= trip.day && d < trip.day + trip.days) {
        for (let n = 0; n < 2; n++) {
          const [text, from, to] = pick(trip.shops)
          card.push([on(d), text, -between(from, to)])
        }
        continue
      }
      const weekend = weekday(on(d)) >= 5
      const times = roll() < (careful ? 0.36 : 0.24) ? 0 : 1 + Math.floor(roll() * (weekend ? 3 : 2))
      for (let n = 0; n < times; n++) {
        const [text, from, to] = weekend && roll() < (careful ? 0.16 : 0.4) ? pick(WEEKEND) : pick(EVERYDAY)
        card.push([on(d), text, -between(from, careful ? Math.min(to, from + 22) : to)])
      }
    }
    // Next month pays this month's card, as people who clear it do.
    bill = Math.round(-card.slice(began).reduce((n, r) => n + r[2], 150.97) * 100) / 100 + 301.94
    bill = Math.round(bill * 100) / 100
  })

  const statements = (source: UsSourceId, last4: string, opening: number, all: [string, string, number][], isCard = false): ReadStatement[] => {
    const id = `example-${last4}`
    let balance = Math.round(opening * 100)
    return months.map((m) => {
      const rows = all.filter(([d]) => monthOf(d) === m).sort((a, b) => a[0].localeCompare(b[0]))
      const txns = rows.map(([date, text, dollars], n): Txn => {
        const amount = Math.round(dollars * 100)
        balance += amount
        return { id: `${id}:${m}:${n}`, account: id, date, text, amount, balance }
      })
      return { kind: 'account', account: { id, source, last4, ...(isCard ? { card: true } : {}) }, info: { id: `${id}:${m}`, account: id, from: `${m}-01`, to: addDays(`${addMonths(m, 1)}-01`, -1), rows: txns.length, adds: true }, txns }
    })
  }

  const now = dice(7)
  const typed: Typed[] = []
  for (let d = `${monthOf(today)}-01`; d <= today; d = addDays(d, 1)) {
    const times = now() < 0.3 ? 0 : 1 + Math.floor(now() * 2)
    for (let n = 0; n < times; n++) {
      const [text, from, to] = EVERYDAY[Math.floor(now() * EVERYDAY.length)]
      const amount = -Math.round((from + (Math.min(to, from + 22) - from) * now()) * 100)
      const { name, category } = payeeOf(text, amount, 'us', true)
      typed.push({ id: `typed:${d}:${n}`, date: d, name, amount, category })
    }
  }
  const invested = exampleHoldings(today, MADE, 'fidelity', new Set(['912828EX9']))
  const state = addRead(emptyMoney('us'), [
    ...statements('chase', '0001', 3120, bank),
    ...statements('ally', '0002', 8400, saved),
    ...statements('amex', '0003', -912.4, card, true),
    ...invested.holdings.map((holdings): ReadStatement => ({ kind: 'holdings', holdings })),
  ])
  return {
    ...state,
    typed,
    caps: { food: 350_00, groceries: 450_00, transport: 120_00 },
    limit: 45_00,
    targets: { equity: 60, shares: 20, debt: 10, gold: 5, cash: 5 },
    trades: invested.trades,
    own: [
      { id: '401k', kind: '401k', name: '401(k) at work', value: 48_200_00, on: `${last}-28`, matures: null },
      { id: 'hsa', kind: 'hsa', name: 'HSA', value: 4_650_00, on: `${last}-28`, matures: null },
      { id: 'cd', kind: 'cd', name: '12-month CD', value: 5_000_00, on: `${last}-28`, matures: `${addMonths(last, 2)}-12` },
      { id: 'loan', kind: 'loan', name: 'Student loan', value: 18_400_00, on: `${last}-28`, matures: null },
    ],
    travel: { ...NO_TRAVEL, been: ['124', '484', '826'], trips: [{ id: 'japan', name: 'Tokyo and Kyoto', from: `${addMonths(last, -26)}-06`, to: `${addMonths(last, -26)}-17` }] },
    goals: [
      { id: 'cushion', name: 'Emergency fund', target: 6, unit: 'months', by: null, from: ['bank', 'h:CASH', 'o:cd'] },
      { id: 'home', name: 'Down payment on a home', target: 60_000_00, unit: 'amount', by: addMonths(last, 40), from: ['h:EXSMX', 'h:EXBDX'] },
    ],
  }
}

/** Tickers no exchange has: they end in the letters this app uses for made-up things. */
const MADE: Made[] = [
  { isin: 'EXFVX', name: 'Example 500 Index Fund', kind: 'fund', price: 148, drift: 0.0105, market: 1, own: 0.002, units: 64, monthly: [[200, 1, 24], [260, 25, 46]] },
  { isin: 'EXWLX', name: 'Example Total World Fund', kind: 'fund', price: 92, drift: 0.0095, market: 0.95, own: 0.006, units: 40, monthly: [[80, 1, 46]] },
  { isin: 'EXSMX', name: 'Example Small Company Fund', kind: 'fund', price: 54, drift: 0.0125, market: 1.35, own: 0.016, units: 22, monthly: [[60, 6, 46]] },
  { isin: 'EXTDX', name: 'Example Target Date 2060 Fund', kind: 'fund', price: 21, drift: 0.0085, market: 0.85, own: 0.003, units: 160 },
  { isin: 'EXBDX', name: 'Example Aggregate Bond Fund', kind: 'fund', price: 10.4, drift: 0.0035, market: 0.05, own: 0.002, units: 310, monthly: [[50, 12, 46]] },
  { isin: 'CASH', name: 'Cash and money market', kind: 'fund', price: 1, drift: 0, market: 0, own: 0, units: 420, once: { 22: 260, 38: -180 } },
  { isin: 'EXGLD', name: 'Example Gold ETF', kind: 'fund', price: 38, drift: 0.0165, market: -0.3, own: 0.003, units: 24, once: { 15: 12 }, with: ['gold', 1] },
  { isin: '912828EX9', name: 'Example Treasury Note due 2029', kind: 'bond', price: 98.5, drift: 0.0004, market: 0, own: 0.003, units: 20 },
  { isin: 'EXIND', name: 'Example Industries', kind: 'share', price: 148, drift: 0.009, market: 1.05, own: 0.05, units: 9, once: { 10: 4, 27: 3 } },
  { isin: 'EXBNK', name: 'Example Bank', kind: 'share', price: 64, drift: -0.004, market: 1.1, own: 0.05, units: 16, once: { 4: 8, 19: 6 } },
  { isin: 'EXSFT', name: 'Example Software', kind: 'share', price: 212, drift: 0.008, market: 0.8, own: 0.03, units: 6, once: { 16: 4 }, news: { 26: -0.17 }, with: ['tech', 1] },
  { isin: 'EXMTR', name: 'Example Motors', kind: 'share', price: 236, drift: 0.022, market: 1.25, own: 0.07, units: 5, once: { 13: 2 }, split: { at: 21, by: 5, isin: 'EXMTR' }, news: { 9: 0.21 } },
  { isin: 'EXPWR', name: 'Example Power', kind: 'share', price: 31, drift: 0.03, market: 1.4, own: 0.045, units: 40, once: { 34: -18 }, news: { 29: 0.24, 37: -0.19, 38: -0.14 }, with: ['heavy', 1] },
  { isin: 'EXPNT', name: 'Example Paints', kind: 'share', price: 118, drift: -0.012, market: 0.7, own: 0.045, units: 7, once: { 30: -7 } },
  { isin: 'EXFDS', name: 'Example Foods', kind: 'share', price: 58, drift: 0.007, market: 0.35, own: 0.035, units: 14, once: { 25: 6 } },
  { isin: 'EXCHP', name: 'Example Chips', kind: 'share', price: 96, drift: 0.026, market: 1.5, own: 0.05, units: 0, once: { 14: 8, 28: 5 }, news: { 17: 0.33, 20: 0.27, 33: -0.26 }, with: ['tech', 1.5] },
  { isin: 'EXRTY', name: 'Example Realty REIT', kind: 'share', price: 27, drift: 0.005, market: 0.4, own: 0.018, units: 0, once: { 13: 30 } },
]

const FIRMS: [string, string, 'large' | 'mid' | 'small'][] = [
  ['Example Industries', 'Industry', 'large'], ['Example Bank', 'Banks and finance', 'large'], ['Example Software', 'Technology', 'large'], ['Example Motors', 'Cars and parts', 'large'], ['Example Power', 'Power', 'mid'],
  ['Example Cloud', 'Technology', 'large'], ['Example Phones', 'Technology', 'large'], ['Example Foods', 'Everyday goods', 'large'], ['Example Pharma', 'Health', 'large'], ['Example Chips', 'Technology', 'large'],
  ['Example Payments', 'Banks and finance', 'large'], ['Example Streaming', 'Media', 'mid'], ['Example Hotels', 'Travel and leisure', 'mid'], ['Example Clinics', 'Health', 'mid'], ['Example Homes', 'Building', 'small'], ['Example Tools', 'Industry', 'small'], ['Example Labs', 'Health', 'small'],
]
const OWN: Record<number, string> = { 0: 'EXIND', 1: 'EXBNK', 2: 'EXSFT', 3: 'EXMTR', 4: 'EXPWR', 7: 'EXFDS', 9: 'EXCHP' }

/** What is inside the example's funds. */
export function usExampleInside(today: string): InsideData {
  const code = (i: number) => OWN[i] ?? `EXF${String(i).padStart(2, '0')}`
  const asOf = addDays(`${monthOf(today)}-01`, -1)
  const fund = (weights: Record<number, number>) => ({ asOf, companies: Object.entries(weights).map(([i, w]) => ({ isin: code(Number(i)), share: w / 1000 })) })
  return {
    companies: Object.fromEntries(FIRMS.map(([name, sector, size], i) => [code(i), { name, sector, size }])),
    funds: {
      EXFVX: fund({ 2: 128, 5: 142, 6: 136, 9: 118, 1: 72, 0: 58, 3: 54, 7: 61, 8: 84, 10: 76, 11: 38 }),
      EXWLX: fund({ 2: 84, 5: 92, 6: 88, 9: 71, 1: 66, 0: 62, 3: 48, 7: 70, 8: 78, 10: 52, 12: 41, 13: 46 }),
      EXSMX: fund({ 4: 92, 12: 104, 13: 118, 14: 168, 15: 174, 16: 152 }),
    },
  }
}
