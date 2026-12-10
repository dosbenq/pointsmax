import { describe, expect, it } from 'vitest'
import { allowanceScope, allowanceText, daysBetween, daysText, describeRatio, formatDate, formatDateLong, formatLakh, formatNumber, numberGlyphs, numberWord, periodCount, periodWord, ratioText, unitWord } from './format'
import type { Allowance } from './types'

describe('format', () => {
  it('groups digits the Indian way', () => {
    expect(formatNumber(150000)).toBe('1,50,000')
    expect(formatNumber(12000000)).toBe('1,20,00,000')
    expect(formatNumber(999.6)).toBe('1,000')
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('∞')
    expect(numberGlyphs(150000)).toEqual(['1', ',', '5', '0', ',', '0', '0', '0'])
  })

  it('shortens to lakh and crore', () => {
    expect(formatLakh(30000)).toBe('30,000')
    expect(formatLakh(150000)).toBe('1.5 lakh')
    expect(formatLakh(100000)).toBe('1 lakh')
    expect(formatLakh(12000000)).toBe('1.2 crore')
  })

  it('writes ratios, units and periods', () => {
    expect(ratioText([1, 2])).toBe('1 : 2')
    expect(describeRatio([1, 2], 'EDGE Miles', 'airline')).toBe('1 EDGE Mile becomes 2 miles')
    expect(describeRatio([2, 1], 'Reward Points', 'hotel')).toBe('2 Reward Points become 1 point')
    expect(unitWord('airline', 1)).toBe('mile')
    expect(unitWord('hotel')).toBe('points')
    expect(periodWord('month')).toBe('a month')
    expect(periodWord('transaction_or_year')).toBe('a year')
    expect(periodCount(1, 'year')).toBe('1 year')
    expect(periodCount(3, 'month')).toBe('3 months')
    expect(periodCount(2, 'year', true)).toBe('2 calendar years')
    expect(numberWord(3)).toBe('three')
    expect(numberWord(40)).toBe('40')
  })

  it('describes allowances', () => {
    const a: Allowance = { id: 'x', amount: 30000, unit: 'EDGE Miles', counts: 'card_points', period: 'year', readAsYear: false, shared: true, sharedWith: 'all Group A partners', group: 'A', per: null, card: 'axis-atlas' }
    expect(allowanceText(a, 'EDGE Miles')).toBe('30,000 EDGE Miles a year')
    expect(allowanceText({ ...a, unit: 'points', period: 'month' }, 'Reward Points')).toBe('30,000 Reward Points a month')
    expect(allowanceScope(a)).toBe('Shared by all Group A partners')
    expect(allowanceScope({ ...a, counts: 'programme_units' })).toBe("The programme's own yearly limit")
  })

  it('formats dates without time zones', () => {
    expect(formatDate('2027-01-01')).toBe('1 Jan 2027')
    expect(formatDateLong('2027-01-01')).toBe('1 January 2027')
    expect(daysBetween('2026-12-10', '2027-01-01')).toBe(22)
    expect(daysText(22)).toBe('in 22 days')
    expect(daysText(1)).toBe('tomorrow')
    expect(daysText(-3)).toBe('3 days ago')
  })
})
