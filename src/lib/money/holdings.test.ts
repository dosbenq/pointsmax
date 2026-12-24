import { describe, expect, it } from 'vitest'
import { kindOf, printedTotal, readHoldings, statementDay } from './holdings'
import { toLines } from './lines'

const page = (rows: string[][]) => toLines(rows.flatMap((cells, r) => cells.map((text, c) => ({ text, x: 30 + c * 160, y: 800 - r * 16, width: text.length * 5, height: 9 }))), 1)

describe('what the holdings reader once got wrong', () => {
  it('reads government and gold bonds, and tells company bonds from shares', () => {
    const r = readHoldings(page([
      ['NSDL Consolidated Account Statement'],
      ['Statement for the period from 01-Nov-2026 to 30-Nov-2026'],
      ['IN0020200120', 'EXAMPLE SGB 2028', '12', '7,000.00', '84,000.00'],
      ['IN0020190016', 'EXAMPLE GOVT 7.26% 2029', '10', '100.00', '1,000.00'],
      ['INE000A07018', 'EXAMPLE FINANCE 9% 2028', '20', '1,000.00', '20,000.00'],
      ['INE000A01018', 'EXAMPLE MOTORS', '50', '1,020.50', '51,025.00'],
      ['Total Portfolio Value', '1,56,025.00'],
    ]), 'nsdl')
    if (r.kind !== 'holdings') throw new Error('not read')
    expect(r.holdings.items.map((i) => [i.isin, i.kind])).toEqual([['IN0020200120', 'gold'], ['INE000A01018', 'share'], ['INE000A07018', 'bond'], ['IN0020190016', 'bond']])
    expect(r.holdings.printed).toBe(156025_00)
    expect(r.holdings.items.reduce((n, i) => n + i.value, 0)).toBe(r.holdings.printed)
  })

  it('dates a statement by its period, not by the latest date near the top', () => {
    expect(statementDay(['Consolidated Account Statement', 'Generated on 15-Jan-2027', 'Statement for the period from 01-Nov-2026 to 30-Nov-2026'])).toBe('2026-11-30')
    expect(statementDay(['Printed 15-Jan-2027', 'Holdings as on 30-Nov-2026'])).toBe('2026-11-30')
    expect(statementDay(['Statement Period', '01-Nov-2026 to 30-Nov-2026', 'Next one on 10-Jan-2027'])).toBe('2026-11-30')
  })

  it('finds a printed total on its own line or the next, and says when there is none', () => {
    expect(printedTotal(['Grand Total', 'Rs 1,23,456.78'])).toBe(123456_78)
    expect(printedTotal(['Nothing here 12.00'])).toBeNull()
    expect(kindOf('INE000A14011')).toBe('bond')
  })
})
