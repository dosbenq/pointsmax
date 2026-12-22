import { describe, expect, it } from 'vitest'
import { makeStatement, makePdf } from '../../../scripts/money/make-pdf.mjs'
import { readPdf } from './read'
import type { ReadStatement } from './types'

// Made-up statements in the layouts Indian banks use. No real statement is in the repository.

type Account = Extract<ReadStatement, { kind: 'account' }>
async function read(pdf: Uint8Array, source: Parameters<typeof readPdf>[1] = null, passwords: string[] = []): Promise<Account[]> {
  const r = await readPdf(pdf, source, passwords)
  if (!r.ok) throw new Error(r.why)
  return r.found.filter((f): f is Account => f.kind === 'account')
}
const rs = (n: number) => Math.round(n * 100)

const withdrawalDeposit = {
  head: ['HDFC BANK LIMITED', 'MR A PERSON', 'Account No : 50100123456789', 'RTGS/NEFT IFSC : HDFC0000123', 'Statement From : 01/11/2026 To : 30/11/2026'],
  columns: [
    { name: 'Date', x: 30 },
    { name: 'Narration', x: 80 },
    { name: 'Chq./Ref.No.', x: 340 },
    { name: 'Value Dt', x: 430 },
    { name: 'Withdrawal Amt.', x: 580, right: true },
    { name: 'Deposit Amt.', x: 690, right: true },
    { name: 'Closing Balance', x: 810, right: true },
  ],
  rows: [
    ['01/11/26', ['NEFT CR-CITI0000002-ACME TECHNOLOGIES PVT LTD', '-A PERSON-CITIN26000000001'], 'CITIN26000000001', '01/11/26', '', '1,85,000.00', '2,35,000.00'],
    ['02/11/26', ['UPI-SWIGGY-SWIGGY@YBL-YESB0YBLUPI-530112345678', '-PAYMENT FROM PHONE'], '0000530112345678', '02/11/26', '450.00', '', '2,34,550.00'],
    ['02/11/26', 'ACH D- INDIAN CLEARING CORP-0000123456', '0000001234567890', '02/11/26', '25,000.00', '', '2,09,550.00'],
    ['30/11/26', 'INTEREST PAID TILL 30-NOV-2026', '000000000000000', '30/11/26', '', '512.50', '2,10,062.50'],
  ],
  foot: ['STATEMENT SUMMARY :-', 'Opening Balance 50,000.00 Dr Count 2 Cr Count 2', 'This is a computer generated statement.'],
}

describe('reading a bank statement', () => {
  it('reads withdrawal and deposit columns, wrapped narrations and the balance check', async () => {
    const [a] = await read(makeStatement(withdrawalDeposit))
    expect(a.account).toEqual({ id: 'hdfc-6789', source: 'hdfc', last4: '6789' })
    expect(a.info).toMatchObject({ from: '2026-11-01', to: '2026-11-30', rows: 4, adds: true })
    expect(a.txns.map((t) => [t.date, t.amount, t.balance])).toEqual([
      ['2026-11-01', rs(185000), rs(235000)],
      ['2026-11-02', rs(-450), rs(234550)],
      ['2026-11-02', rs(-25000), rs(209550)],
      ['2026-11-30', rs(512.5), rs(210062.5)],
    ])
    expect(a.txns[1].text).toContain('SWIGGY')
    expect(a.txns[1].text).toContain('PAYMENT FROM PHONE')
    expect(a.txns[3].text).not.toMatch(/SUMMARY|Opening|Page/)
  })

  it('opens a locked file with the right password only', async () => {
    const pdf = makeStatement({ ...withdrawalDeposit, password: '12345678' })
    expect(await readPdf(pdf, 'hdfc', [])).toEqual({ ok: false, why: 'locked' })
    expect(await readPdf(pdf, 'hdfc', ['00000000', '11111111'])).toEqual({ ok: false, why: 'locked' })
    const [a] = await read(pdf, 'hdfc', ['00000000', '12345678'])
    expect(a.txns).toHaveLength(4)
  })

  it('says so when a file is not a PDF', async () => {
    expect(await readPdf(new TextEncoder().encode('hello'), null, [])).toEqual({ ok: false, why: 'broken' })
  })

  it('reads one amount column with Dr and Cr marks, and dates without a year', async () => {
    const [a] = await read(
      makeStatement({
        head: ['IDFC FIRST Bank', 'Account Number : 10012345678', 'Statement Period : 01-Nov-2026 to 30-Nov-2026'],
        columns: [
          { name: 'Transaction Date', x: 30 },
          { name: 'Particulars', x: 140 },
          { name: 'Amount', x: 560, right: true },
          { name: 'Type', x: 590 },
          { name: 'Balance', x: 760, right: true },
        ],
        rows: [
          ['', 'Opening Balance', '', '', '10,000.00'],
          ['3 Nov', 'UPI/MOB/530112345678/BLINKIT/UPI', '820.00', 'DR', '9,180.00'],
          ['9 Nov', 'IMPS-IN/530112345679/A FRIEND', '2,000.00', 'CR', '11,180.00'],
        ],
      }),
    )
    expect(a.account.id).toBe('idfc-5678')
    expect(a.info.adds).toBe(true)
    expect(a.txns.map((t) => [t.date, t.amount])).toEqual([['2026-11-03', rs(-820)], ['2026-11-09', rs(2000)]])
  })

  it('reads stacked column names, narrations centred on their row, and a second page', async () => {
    const rows = Array.from({ length: 24 }, (_, i) => [
      `${String(i + 1).padStart(2, '0')} Nov 2026`,
      [`TO TRANSFER-UPI/DR/5301123456${i + 10}/`, `SHOP ${i + 1}/YESB/shop${i + 1}@ybl/`, 'UPI--'],
      `${(100 + i).toFixed(2)}`,
      '',
      (100000 - ((100 + 99 + i + 1) * (i + 1)) / 2).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
    ])
    const [a] = await read(
      makeStatement({
        head: ['State Bank of India', 'Account Number : 00000020123456789', 'Account Statement from 1 Nov 2026 to 30 Nov 2026', 'IFS Code : SBIN0001234'],
        columns: [
          { name: ['Txn', 'Date'], x: 30 },
          { name: 'Description', x: 120 },
          { name: 'Debit', x: 560, right: true },
          { name: 'Credit', x: 660, right: true },
          { name: 'Balance', x: 780, right: true },
        ],
        rows,
        perPage: 14,
        centred: true,
      }),
    )
    expect(a.txns).toHaveLength(24)
    expect(a.info.adds).toBe(true)
    a.txns.forEach((t, i) => {
      expect(t.amount).toBe(rs(-(100 + i)))
      expect(t.text).toBe(`TO TRANSFER-UPI/DR/5301123456${i + 10}/ SHOP ${i + 1}/YESB/shop${i + 1}@ybl/ UPI--`)
    })
  })

  it('reads a statement printed newest first', async () => {
    const [a] = await read(
      makeStatement({
        head: ['Kotak Mahindra Bank', 'Account No. 1234567890'],
        columns: [
          { name: 'Date', x: 30 },
          { name: 'Description', x: 120 },
          { name: 'Amount', x: 560, right: true },
          { name: 'Balance', x: 780, right: true },
        ],
        // No sign and no Dr or Cr: only the balance says which way it went.
        rows: [
          ['05-11-2026', 'UPI/ZOMATO/1', '300.00', '10,700.00'],
          ['04-11-2026', 'NEFT/SOMEONE', '1,000.00', '11,000.00'],
          ['03-11-2026', 'UPI/METRO/2', '50.00', '10,000.00'],
        ],
      }),
    )
    expect(a.info.adds).toBe(true)
    expect(a.txns.map((t) => [t.date, t.amount])).toEqual([['2026-11-03', rs(50)], ['2026-11-04', rs(1000)], ['2026-11-05', rs(-300)]])
  })

  it('says when the rows do not add up', async () => {
    const rows = withdrawalDeposit.rows.map((r) => [...r])
    rows[2][6] = '2,00,000.00'
    const [a] = await read(makeStatement({ ...withdrawalDeposit, rows }))
    expect(a.info.adds).toBe(false)
  })

  it('keeps two accounts in one file apart', async () => {
    const table = (account: string, rows: string[][], top: number) => [
      { x: 30, y: top, text: `Account No : ${account}` },
      ...[['Date', 30], ['Particulars', 120], ['Debit', 500], ['Credit', 600], ['Balance', 700]].map(([text, x]) => ({ text: String(text), x: Number(x), y: top + 24 })),
      ...rows.flatMap((r, i) => r.map((text, c) => ({ text, x: [30, 120, 500, 600, 700][c], y: top + 48 + i * 14 }))),
    ]
    const found = await read(
      makePdf([[
        { x: 30, y: 30, text: 'Axis Bank' },
        ...table('911010012345678', [['01-11-2026', 'UPI/P2M/1/UBER', '200.00', '-', '800.00'], ['02-11-2026', 'UPI/P2M/2/UBER', '100.00', '-', '700.00']], 60),
        ...table('911010087654321', [['05-11-2026', 'NEFT/ACME', '-', '900.00', '900.00']], 220),
      ]]),
    )
    expect(found.map((f) => [f.account.id, f.txns.length])).toEqual([['axis-5678', 2], ['axis-4321', 1]])
  })

  it('leaves card statements for later', async () => {
    const r = await readPdf(makePdf([[{ x: 30, y: 40, text: 'Credit Card Statement' }, { x: 30, y: 60, text: 'Total Amount Due 1,000.00' }]]), 'axis', [])
    expect(r).toEqual({ ok: true, found: [{ kind: 'card' }] })
  })
})

describe('reading holdings', () => {
  it('reads a demat statement by units times price', async () => {
    const r = await readPdf(
      makePdf([[
        { x: 30, y: 30, text: 'NSDL Consolidated Account Statement' },
        { x: 30, y: 44, text: 'Statement for the period from 01-Nov-2026 to 30-Nov-2026' },
        ...[['INE000A01018', 30], ['EXAMPLE MOTORS LIMITED', 130], ['2.00', 400], ['50', 460], ['1,020.50', 540], ['51,025.00', 640]].map(([text, x]) => ({ text: String(text), x: Number(x), y: 90 })),
        ...[['INF000K01AB4', 30], ['EXAMPLE FLEXI CAP FUND - DIRECT GROWTH', 130], ['1,234.567', 400], ['81.2340', 520], ['1,00,288.82', 640]].map(([text, x]) => ({ text: String(text), x: Number(x), y: 110 })),
      ]], { password: 'ABCDE1234F' }),
      'nsdl',
      ['ABCDE1234F'],
    )
    if (!r.ok || r.found[0].kind !== 'holdings') throw new Error('not read')
    expect(r.found[0].holdings).toMatchObject({
      source: 'nsdl',
      asOf: '2026-11-30',
      items: [
        { isin: 'INF000K01AB4', name: 'EXAMPLE FLEXI CAP FUND - DIRECT GROWTH', kind: 'fund', units: 1234.567, value: rs(100288.82) },
        { isin: 'INE000A01018', name: 'EXAMPLE MOTORS LIMITED', kind: 'share', units: 50, value: rs(51025) },
      ],
    })
  })

  it('reads a mutual fund statement by its closing balance and market value', async () => {
    const r = await readPdf(
      makePdf([[
        { x: 30, y: 30, text: 'Consolidated Account Statement' },
        { x: 30, y: 44, text: '01-Apr-2026 To 30-Nov-2026' },
        { x: 30, y: 80, text: 'P123-Example Index Fund - Direct Plan - ISIN: INF111K01CD2 Registrar : CAMS' },
        { x: 30, y: 100, text: '05-Nov-2026 Purchase 5,000.00 100.000 50.0000 600.000' },
        { x: 30, y: 120, text: 'Closing Unit Balance: 600.000 NAV on 30-Nov-2026: INR 52.0000 Market Value on 30-Nov-2026: INR 31,200.00' },
      ]]),
      null,
      [],
    )
    if (!r.ok || r.found[0].kind !== 'holdings') throw new Error('not read')
    expect(r.found[0].holdings.items).toEqual([{ isin: 'INF111K01CD2', name: 'Example Index Fund - Direct Plan', kind: 'fund', units: 600, value: rs(31200) }])
  })
})
