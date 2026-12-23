import { describe, expect, it } from 'vitest'
import { candidates, fieldLabel, fieldsNeeded, readHint, ruleInWords, rulesTried, templatesFromHint, type Details } from './passwords'

const me: Details = { name: 'Mr. C.K. Ajay Kumar', dob: '1982-09-16', mobile: '98765 12345', pan: 'abcde1234f', 'id:hdfc': '1234 5678', 'id:axis': '009001234' }

describe('working out a password', () => {
  it("fills each bank's rule with the owner's details", () => {
    expect(candidates('hdfc', me)).toEqual(['12345678'])
    expect(candidates('sbi', me)).toEqual(['12345160982'])
    expect(candidates('axis', me)).toEqual(['CKAJ1609', 'CKAJ009001234'])
    expect(candidates('idfc', me)).toEqual(['16091982', 'ABCDE1234F'])
    expect(candidates('icici', me)).toEqual(['ckaj1609', 'CKAJ1609'])
    expect(candidates('nsdl', me)).toEqual(['ABCDE1234F', 'abcde1234f'])
  })

  it('tries nothing it has no details for', () => {
    expect(candidates('hdfc', { name: 'A Person', dob: '1990-01-02' })).toEqual([])
    expect(candidates('other', me)).toEqual([])
    expect(candidates('sbi', { ...me, mobile: '12' })).toEqual([])
  })

  // The banks' own wording, December 2026.
  const emails: [string, string, string[]][] = [
    ['birth date', 'Click and open the attachment. You will be asked to enter an 8-character password which will be your birth date in ddmmyyyy format. E.g., if you were born on December 29th, 1983, your password is 29121983. Do not share your password with anyone.', ['{DDMMYYYY}']],
    ['mobile and birth date', 'Your e-account statement is protected by a password, which is the last five digits of customer registered mobile number and date of birth (DOB) in DDMMYY format registered with Bank.', ['{mobile5}{DDMMYY}']],
    ['name, then either of two', 'Your password is the combination of four letters of your name in UPPER CASE (as it appears on your Account Statement. Ignore spaces and periods, if any) and nine digits of your Customer ID or four digits of your date of birth.', ['{NAME4}{id}']],
    ['the rule in the next sentence', 'The password is of 13 characters. It is a combination of the first 4 letters of your name, in upper case , as it appears on your Account statement (ignore spaces and periods, if any) and the 9 digits of your customer id. The customer id would be available in the first page of your cheque book.', ['{NAME4}{id}']],
    ['customer ID', 'How to open it. Enter your Customer ID as the password.', ['{id}']],
    ['PAN', 'Password : Sole/first holder PAN in capital letters.', ['{PAN}']],
  ]
  it.each(emails)('reads the rule in an email: %s', (_, body, templates) => {
    const hint = readHint(body)
    expect(hint).not.toBeNull()
    expect(hint).not.toMatch(/do not share/i)
    expect(templatesFromHint(hint)).toEqual(expect.arrayContaining(templates))
  })

  it('has no hint when an email only warns about passwords', () => {
    expect(readHint('We will never ask for your password, PAN or customer ID.')).toBeNull()
    expect(readHint('Your statement is attached.')).toBeNull()
  })

  it('tries the rule in the email before the usual one', () => {
    expect(candidates('hdfc', me, 'Your password is your birth date in ddmmyyyy format.')).toEqual(['16091982', '12345678'])
  })
})

describe('asking for as little as possible', () => {
  it('asks once for a detail that opens several banks, and only for what is needed', () => {
    const need = fieldsNeeded([
      { source: 'idfc', hint: null },
      { source: 'axis', hint: null },
      { source: 'sbi', hint: null },
      { source: 'hdfc', hint: null },
      { source: 'nsdl', hint: null },
      { source: 'axis', hint: null },
    ])
    expect(need.map((n) => n.field)).toEqual(['name', 'dob', 'mobile', 'pan', 'id:hdfc'])
    expect(need.find((n) => n.field === 'dob')!.opens).toEqual(expect.arrayContaining(['sbi', 'axis']))
  })

  const either = 'Your password is four letters of your name in UPPER CASE and nine digits of your Customer ID or four digits of your date of birth.'
  const idOnly = 'The password is of 13 characters. It is a combination of the first 4 letters of your name, in upper case and the 9 digits of your customer id.'
  it('asks for every detail when one bank locks its files in two ways', () => {
    const need = fieldsNeeded([{ source: 'axis', hint: either }, { source: 'axis', hint: idOnly }])
    expect(need.map((n) => n.field)).toEqual(['name', 'id:axis'])
    expect(fieldsNeeded([{ source: 'idfc', hint: null }, { source: 'axis', hint: either }, { source: 'axis', hint: idOnly }]).map((n) => n.field)).toEqual(['name', 'dob', 'id:axis'])
  })

  it('asks for what the next rule needs when the first did not open a file', () => {
    const tried = rulesTried('axis', { name: 'A Person', dob: '1990-01-02' }, either)
    expect(tried).toEqual(['{NAME4}{DDMM}'])
    expect(fieldsNeeded([{ source: 'axis', hint: either, tried }]).map((n) => n.field)).toEqual(['name', 'dob', 'id:axis'])
    expect(ruleInWords(tried[0], 'axis')).toBe('the first four letters of your name in capitals, then the day and month you were born')
  })

  it('puts back the zeros a customer number is often written without', () => {
    expect(candidates('axis', { name: 'C.K. Ajay Kumar', 'id:axis': '9001234' })).toEqual(['CKAJ009001234'])
  })

  it("uses each bank's own word for a customer number", () => {
    expect(fieldLabel('id:kotak')).toBe('Kotak Mahindra Bank CRN')
    expect(fieldLabel('id:hdfc')).toBe('HDFC Bank customer ID')
  })
})
