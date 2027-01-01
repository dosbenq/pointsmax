import { describe, expect, it } from 'vitest'
import { usPayeeOf } from './payees'

const at = (text: string, amount = -1000, card = false) => {
  const { name, category } = usPayeeOf(text, amount, card)
  return [name, category]
}

describe('usPayeeOf', () => {
  it.each([
    ['SQ *BLUE DOOR COFFEE AUSTIN TX', 'Blue Door Coffee', 'food'],
    ['TST* THE CORNER TABLE NEW YORK NY', 'The Corner Table', 'food'],
    ['STARBUCKS STORE 12345 SEATTLE WA', 'Starbucks', 'food'],
    ['AMZN Mktp US*2K4AB1C30', 'Amazon', 'shopping'],
    ['TRADER JOE S #552 BROOKLYN NY', "Trader Joe's", 'groceries'],
    ['PURCHASE AUTHORIZED ON 11/03 SHELL OIL 57444', 'Gas', 'transport'],
    ['UBER *EATS HELP.UBER.COM CA', 'Uber Eats', 'food'],
    ['UBER   *TRIP', 'Uber', 'transport'],
    ['CHASE CREDIT CRD AUTOPAY PPD ID: 4760039224', 'Card payment', 'card'],
    ['FID BKG SVC LLC MONEYLINE PPD ID: 123', 'Fidelity', 'invested'],
    ['Zelle payment to Jo Example JPM99a1b2c3', 'Jo Example', 'people'],
    ['ZELLE PAYMENT TO EXAMPLE PROPERTY MGMT RENT', 'Example Property Mgmt Rent', 'home'],
    ['ATM WITHDRAWAL 001234 11/03 5TH AVE', 'Cash withdrawal', 'cash'],
    ['Online Transfer to SAV ...1234 transaction#: 111', 'Transfer', 'moved'],
    ['CHECK 1042', 'Check 1042', 'other'],
    ['EXAMPLE HARDWARE 0042 PEORIA IL', 'Example Hardware Peoria', 'other'],
  ])('%s', (text, name, category) => expect(at(text)).toEqual([name, category]))

  it('reads money in', () => {
    expect(at('EXAMPLE CORP DES:PAYROLL ID:1234', 250000)).toEqual([expect.stringContaining('Example'), 'salary'])
    expect(at('INTEREST PAYMENT', 12)).toEqual(['Interest', 'interest'])
    expect(at('Payment Thank You-Mobile', 50000, true)).toEqual(['Card payment', 'moved'])
    // A refund from a shop keeps the shop's kind.
    expect(at('AMAZON.COM RETURN', 2000, true)).toEqual(['Amazon', 'shopping'])
  })
})
