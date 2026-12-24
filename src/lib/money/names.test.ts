import { describe, expect, it } from 'vitest'
import { shortName } from './names'

describe('names short enough for a chart', () => {
  it.each([
    ['RELIANCE INDUSTRIES LIMITED EQUITY SHARES', 'Reliance Industries'],
    ['HDFC BANK LIMITED - EQUITY SHARES', 'HDFC Bank'],
    ['ITC LIMITED', 'ITC'],
    ['TATA CONSULTANCY SERVICES LTD.', 'Tata Consultancy Services'],
    ['OIL INDIA LIMITED', 'Oil India'],
    ['STATE BANK OF INDIA NEW EQUITY SHARES WITH FACE VALUE RE 1/- AFTER SPLIT', 'State Bank of India'],
    ['ABC Mutual Fund - ABC Flexi Cap Fund - Direct Plan - Growth Option', 'ABC Flexi Cap'],
    ['PARAG PARIKH FLEXI CAP FUND - DIRECT PLAN GROWTH', 'Parag Parikh Flexi Cap'],
    ['Example Small Cap Fund Regular Growth', 'Small Cap'],
    ['Example Gold Bond 2029', 'Gold Bond 2029'],
    ['LIMITED', 'Limited'],
  ])('%s → %s', (full, short) => expect(shortName(full)).toBe(short))

  it('cuts a long one at a word', () => {
    expect(shortName('ANOTHER EXTREMELY LONG COMPANY NAME OF INDIA LIMITED', 20)).toBe('Another Extremely')
  })
})
