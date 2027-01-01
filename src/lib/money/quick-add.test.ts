import { describe, expect, it } from 'vitest'
import { readQuick } from './quick-add'

const today = '2026-12-30'
const read = (t: string) => {
  const d = readQuick(t, today)
  return d && [d.amount / 100, d.name, d.category, d.date]
}

describe('a payment in a few words', () => {
  it.each([
    ['450 lunch', [-450, 'Lunch', 'food', today]],
    ['auto 80', [-80, 'Auto', 'transport', today]],
    ['Rs 1,250.50 at swiggy', [-1250.5, 'Swiggy', 'food', today]],
    ['1.2k shoes yesterday', [-1200, 'Shoes', 'shopping', '2026-12-29']],
    ['28 dec 300 movie', [-300, 'Movie', 'fun', '2026-12-28']],
    ['300 movie 31 dec', [-300, 'Movie', 'fun', '2025-12-31']],
    ['+500 from mum', [500, 'From mum', 'income', today]],
    ['refund 200', [200, 'Refund', 'income', today]],
    ['₹60 chai', [-60, 'Chai', 'food', today]],
    ['99', [-99, 'Payment', 'other', today]],
  ])('%s', (text, want) => expect(read(text)).toEqual(want))

  it('waits for an amount', () => {
    expect(readQuick('lunch', today)).toBeNull()
    expect(readQuick('', today)).toBeNull()
    expect(readQuick('0 lunch', today)).toBeNull()
  })

  it("goes by the visitor's own choice for a place", () => {
    expect(readQuick('200 swiggy', today, { SWIGGY: 'groceries' })?.category).toBe('groceries')
  })
})

describe("a bank's message", () => {
  it.each([
    ['Sent Rs.450.00 From HDFC Bank A/C *1234 To SWIGGY On 29/12/26 Ref 636312345678 Not You? Call 18002586161', [-450, 'Swiggy', 'food', '2026-12-29']],
    ['ICICI Bank Acct XX123 debited for Rs 1,450.00 on 28-Dec-26; UBER INDIA credited. UPI:636312345678. Call 18002662 for dispute.', [-1450, 'Uber', 'transport', '2026-12-28']],
    ['Dear UPI user A/C X1234 debited by 80.0 on date 30Dec26 trf to RAMESH KUMAR Refno 636312345678. If not u? call 1800111109. -SBI', [-80, 'Ramesh Kumar', 'people', '2026-12-30']],
    ['INR 320.00 debited A/c no. XX1234 30-12-26, 12:30:10 UPI/P2M/636312345678/BLINKIT Not you? SMS BLOCKUPI', [-320, 'Blinkit', 'groceries', '2026-12-30']],
    ['Spent Rs.2,199 On HDFC Bank Card 1234 At MYNTRA On 2026-12-27:10:11:12.Not You?', [-2199, 'Myntra', 'shopping', '2026-12-27']],
    ['Update! INR 1,58,000.00 deposited in HDFC Bank A/c XX1234 on 01-DEC-26 for NEFT Cr-SALARY DEC. Avl bal INR 2,00,000.00', [158000, 'Money in', 'salary', '2026-12-01']],
  ])('%s', (text, want) => expect(read(text)).toEqual(want))

  it('keeps no account or reference number', () => {
    expect(JSON.stringify(readQuick('Sent Rs.450.00 From HDFC Bank A/C *1234 To SWIGGY On 29/12/26 Ref 636312345678', today))).not.toMatch(/1234|6363/)
  })
})
