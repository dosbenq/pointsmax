import { describe, expect, it } from 'vitest'
import { payeeOf } from './payees'

const out = (text: string) => payeeOf(text, -10000)
const into = (text: string) => payeeOf(text, 10000)

describe('who a payment went to', () => {
  it.each([
    ['UPI-SWIGGY-SWIGGY@YBL-YESB0YBLUPI-530112345678-PAYMENT FROM PHONE', 'Swiggy', 'food'],
    ['UPI/P2M/530112345678/Uber India Systems/Payment/AXIS BANK', 'Uber', 'transport'],
    ['TO TRANSFER-UPI/DR/530112345678/BLINKIT/HDFC/blinkit@hd/Pay--', 'Blinkit', 'groceries'],
    ['UPI/P2A/530112345678/RAHUL SHARMA/HDFC BANK/Dinner', 'Rahul Sharma', 'people'],
    ['UPI-PRIYA NAIR-PRIYA.N@OKHDFCBANK-HDFC0000001-530112345678-UPI', 'Priya Nair', 'people'],
    ['ACH D- INDIAN CLEARING CORP-0000123456', 'Mutual fund SIP', 'invested'],
    ['ATW-416021XXXXXX1234-S1ANDL42-MUMBAI', 'Cash withdrawal', 'cash'],
    ['CC 000552XXXXXX1234 AUTOPAY SI-TAD', 'Card bill', 'card'],
    ['POS 416021XXXXXX1234 STARBUCKS BANGKOK', 'Starbucks', 'food'],
    ['UPI/MOB/530112345678/SRI LAKSHMI TRADERS/UPI', 'Sri Lakshmi Traders', 'other'],
    ['ME DC SI 416021XXXXXX1234 NETFLIX', 'Netflix', 'subscriptions'],
    ['UPI-NOBROKER-NOBROKER@ICICI-ICIC0000001-530112345678-RENT NOV', 'Nobroker', 'home'],
  ])('%s', (text, name, category) => {
    expect(out(text)).toMatchObject({ name, category })
  })

  it.each([
    ['NEFT CR-CITI0000002-ACME TECHNOLOGIES PVT LTD-A PERSON-CITIN26000000001', 'Acme Technologies', 'income'],
    ['NEFT-ACME CORP-SALARY NOV 2026', 'Acme Corp', 'salary'],
    ['INTEREST PAID TILL 30-NOV-2026', 'Interest', 'interest'],
    ['UPI-SWIGGY-SWIGGY@YBL-YESB0YBLUPI-530112345678-REFUND', 'Swiggy', 'food'],
  ])('money in: %s', (text, name, category) => {
    expect(into(text)).toMatchObject({ name, category })
  })

  it('never shows a reference number or a UPI handle as a name', () => {
    expect(out('UPI/530112345678/9876543210@ybl/UPI').name).toBe('Unnamed payment')
    expect(out('UPI/530112345678/chai.point@ybl/UPI').name).toBe('Chai Point')
  })
})
