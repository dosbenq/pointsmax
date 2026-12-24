import { describe, expect, it } from 'vitest'
import { exampleMoney } from './example'
import { toLines } from './lines'
import { buildPortfolio } from './portfolio'
import { lifetime, readFundTrades, readTradeFile, taxToday, type Trade } from './trades'
import type { Holding, HoldingsInfo } from './types'

const share = (units: number, price: number, isin = 'INE00EX01010'): Holding => ({ isin, name: 'Example Motors', kind: 'share', units, value: Math.round(units * price * 100) })
const on = (asOf: string, items: Holding[]): HoldingsInfo => ({ source: 'nsdl', asOf, items, printed: null })
const trade = (date: string, units: number, price: number, isin = 'INE00EX01010'): Trade => ({ id: `${isin} ${date} ${units}`, isin, date, units, amount: Math.round(units * price * 100), from: 'broker' })

describe('reading trades', () => {
  it('reads a broker file, whatever its column order, and skips what is not a trade', () => {
    const csv = '\uFEFFsymbol,isin,trade_date,exchange,trade_type,quantity,price,trade_id\n"EXAMPLE, LTD",INE000A01018,2025-04-02,NSE,buy,10,"1,050.50",77\nX,INE000A01018,2025-05-02,NSE,sell,4,1100,78\nX,INE000A01018,,NSE,buy,1,1,79\n'
    expect(readTradeFile(csv)).toEqual([
      { id: 'INE000A01018 2025-04-02 b 77 1', isin: 'INE000A01018', date: '2025-04-02', units: 10, amount: 10505_00, from: 'broker' },
      { id: 'INE000A01018 2025-05-02 s 78 1', isin: 'INE000A01018', date: '2025-05-02', units: -4, amount: -4400_00, from: 'broker' },
    ])
    expect(readTradeFile('Date,Amount\n1,2')).toBeNull()
  })

  it('reads the rows of a detailed fund statement, sales in brackets, and leaves tax rows out', () => {
    const lines = toLines([
      'Example Index Fund - Direct Plan - ISIN: INF000K01AB4 Registrar : CAMS',
      '05-Jan-2025 Purchase - Systematic (1/60) 4,999.75 100.000 49.9975 100.000',
      '05-Jan-2025 *** Stamp Duty *** 0.25',
      '05-Feb-2025 Redemption (2,600.00) (50.000) 52.0000 50.000',
      'Closing Unit Balance: 50.000 NAV on 30-Nov-2026: INR 60.0000 Market Value on 30-Nov-2026: INR 3,000.00',
    ].map((text, i) => ({ text, x: 30, y: 800 - i * 14, width: text.length * 5, height: 9 })), 1)
    expect(readFundTrades(lines).map((t) => [t.date, t.units, t.amount])).toEqual([['2025-01-05', 100, 4999_75], ['2025-02-05', -50, -2600_00]])
  })
})

describe('what was paid', () => {
  it('sells the oldest units first and carries lots through a split', () => {
    const p = buildPortfolio({ holdings: [on('2026-01-31', [share(20, 1000)]), on('2026-02-28', [share(100, 210, 'INE00EX01028')])] })!
    const l = lifetime(p, [trade('2024-01-10', 15, 600), trade('2024-06-10', 10, 800), trade('2025-01-10', -5, 900)])!
    expect(l).toMatchObject({ cost: 14000_00, value: 21000_00, gain: 8500_00, unknown: [] })
    expect([...l.known.values()][0].lots.map((x) => x.units)).toEqual([50, 50])
  })

  it('says nothing about a holding whose trades do not add up to its units', () => {
    const p = buildPortfolio({ holdings: [on('2026-01-31', [share(20, 1000)])] })!
    expect(lifetime(p, [trade('2024-01-10', 15, 600)])).toBeNull()
  })
})

describe('tax if sold today', () => {
  const p = buildPortfolio({ holdings: [on('2026-11-30', [share(100, 5000)])] })!

  it('takes 12.5% above the free amount on units held over a year, and 20% on the rest', () => {
    const l = lifetime(p, [trade('2024-01-10', 50, 1000), trade('2026-06-10', 50, 4000)])!
    expect(taxToday(p, l, '2026-12-24')).toMatchObject({ longGain: 200000_00, shortGain: 50000_00, tax: 9375_00 + 10000_00 })
  })

  it('a short-term loss lowers long-term gains, and sales this tax year use up the free amount', () => {
    const l = lifetime(p, [trade('2024-01-10', 50, 1000), trade('2026-06-10', 50, 6000)])!
    expect(taxToday(p, l, '2026-12-24').tax).toBe(Math.round(25000_00 * 0.125))
    const sold = lifetime(p, [trade('2024-01-09', 50, 1000), trade('2024-01-10', 100, 5000), trade('2026-05-10', -50, 3000)])!
    expect(taxToday(p, sold, '2026-12-24')).toMatchObject({ free: 25000_00, tax: 0 })
  })

  it('counts a year from the day after buying', () => {
    const l = lifetime(p, [trade('2025-12-24', 100, 4000)])!
    expect(taxToday(p, l, '2026-12-24')).toMatchObject({ longGain: 0, shortGain: 100000_00, soon: { on: '2026-12-25' } })
    expect(taxToday(p, l, '2026-12-25')).toMatchObject({ longGain: 100000_00, tax: 0 })
  })

  it('works on the example', () => {
    const s = exampleMoney('2026-12-22')
    const all = buildPortfolio(s)!
    const l = lifetime(all, s.trades)!
    expect(l.unknown.map((x) => x.name)).toEqual(['Example Gold Bond 2029', 'Example Housing Finance Bond 2028'])
    expect(taxToday(all, l, '2026-12-22').tax).toBeGreaterThan(0)
  })
})
