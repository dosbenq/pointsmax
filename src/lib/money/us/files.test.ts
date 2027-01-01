import { describe, expect, it } from 'vitest'
import { addRead, EMPTY_MONEY } from '../money-state'
import { accountName } from '../sources'
import { cents, fitRead, readOfx, readPositions, readUsFile, readUsTable, readUsTrades, usDate } from './files'

// Every name, number and amount is made up; the columns are the ones each bank uses.
const one = (text: string, name = '') => {
  const f = readUsTable(text, name)?.[0]
  if (f?.kind !== 'account') throw new Error(`not read: ${JSON.stringify(f)}`)
  return f
}
const amounts = (text: string, name = '') => one(text, name).txns.map((t) => t.amount)

it('reads American days and amounts', () => {
  expect([usDate('11/03/2026'), usDate('1/2/27'), usDate('20261103120000[0:GMT]'), usDate('Nov 3, 2026'), usDate('Jan-02-2027'), usDate('13/01/2026'), usDate('02/30/2026')]).toEqual(['2026-11-03', '2027-01-02', '2026-11-03', '2026-11-03', '2027-01-02', null, null])
  expect([cents('$1,234.50'), cents('(12.00)'), cents('-12'), cents('+.5'), cents('--')]).toEqual([123450, -1200, -1200, 50, null])
})

describe('bank and card tables', () => {
  it('Chase checking: newest first, balances add up', () => {
    const f = one('Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #\nDEBIT,11/05/2026,"ZELLE PAYMENT TO JO EXAMPLE 123",-50.00,QUICKPAY_DEBIT,1150.00,,\nCREDIT,11/03/2026,"EXAMPLE CORP PAYROLL",1000.00,ACH_CREDIT,1200.00,,', 'Chase4321_Activity_20261130.CSV')
    expect(f.account).toEqual({ id: 'chase-4321', source: 'chase', last4: '4321' })
    expect(f.info).toMatchObject({ adds: true, from: '2026-11-03', to: '2026-11-05' })
    expect(f.txns.at(-1)).toMatchObject({ amount: -5000, balance: 115000 })
  })
  it('Chase card: purchases are below zero already', () => {
    const f = one('Transaction Date,Post Date,Description,Category,Type,Amount,Memo\n11/03/2026,11/04/2026,STARBUCKS STORE 12345,Food & Drink,Sale,-5.75,\n11/10/2026,11/10/2026,Payment Thank You-Mobile,,Payment,400.00,', 'Chase9876_Activity.CSV')
    expect(f.account).toMatchObject({ id: 'chase-card-9876', card: true })
    expect(f.txns.map((t) => t.amount)).toEqual([-575, 40000])
  })
  it('Amex and Discover write purchases above zero', () => {
    expect(amounts('Date,Description,Amount\n11/03/2026,EXAMPLE DINER,20.00\n11/04/2026,EXAMPLE SHOP,35.00\n11/10/2026,AUTOPAY PAYMENT - THANK YOU,-55.00', 'activity amex.csv')).toEqual([-2000, -3500, 5500])
    expect(amounts('Trans. Date,Post Date,Description,Amount,Category\n11/03/2026,11/04/2026,EXAMPLE DINER,20.00,Restaurants')).toEqual([-2000])
  })
  it('Capital One: debit and credit columns on the card, a type column at the bank', () => {
    const f = one('Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit\n2026-11-03,2026-11-04,1111,EXAMPLE DINER,Dining,20.00,\n2026-11-09,2026-11-09,1111,CAPITAL ONE MOBILE PYMT,Payment/Credit,,90.00')
    expect([f.account.id, ...f.txns.map((t) => t.amount)]).toEqual(['capone-card-1111', -2000, 9000])
    expect(amounts('Account Number,Transaction Description,Transaction Date,Transaction Type,Transaction Amount,Balance\n2222,Withdrawal to EXAMPLE,11/05/26,Debit,40.00,60.00\n2222,Deposit,11/03/26,Credit,100.00,100.00')).toEqual([10000, -4000])
  })
  it('Bank of America: a summary stands above the table', () => {
    const f = one('Description,,Summary Amt.\nBeginning balance as of 11/01/2026,,"1,000.00"\n\nDate,Description,Amount,Running Bal.\n11/01/2026,Beginning balance as of 11/01/2026,,"1,000.00"\n11/02/2026,"EXAMPLE MARKET AUSTIN TX","-30.00","970.00"', 'stmt.csv')
    expect([f.account.source, f.txns.length, f.info.adds]).toEqual(['bofa', 1, true])
  })
  it('Wells Fargo: no names over the columns', () => {
    expect(one('"11/03/2026","-12.50","*","","EXAMPLE CAFE"\n"11/02/2026","500.00","*","","EXAMPLE PAYROLL"').txns.map((t) => [t.text, t.amount])).toEqual([['EXAMPLE PAYROLL', 50000], ['EXAMPLE CAFE', -1250]])
  })
  it('Citi: pending rows wait', () => {
    expect(amounts('Status,Date,Description,Debit,Credit\nPending,11/05/2026,EXAMPLE,9.00,\nCleared,11/03/2026,EXAMPLE,20.00,\nCleared,11/04/2026,ONLINE PAYMENT THANK YOU,,-50.00')).toEqual([-2000, 5000])
  })
  it('leaves other tables alone', () => expect(readUsFile('name,colour\na,b', 'x.csv', '2026-12-01')).toEqual({ kind: 'unknown' }))
})

const OFX = (rows: string, end = 'CREDITCARDMSGSRSV1') => `OFXHEADER:100\n\n<OFX><SIGNONMSGSRSV1><SONRS><FI><ORG>B1<FID>10898</FI></SONRS></SIGNONMSGSRSV1><${end}><CCSTMTTRNRS><CCSTMTRS><CURDEF>USD<CCACCTFROM><ACCTID>4000000000009876</CCACCTFROM><BANKTRANLIST><DTSTART>20261101<DTEND>20261130${rows}</BANKTRANLIST><LEDGERBAL><BALAMT>-320.10<DTASOF>20261130</LEDGERBAL></CCSTMTRS></CCSTMTTRNRS></${end}></OFX>`

it('reads a Quicken file, and keeps no full number', () => {
  const f = readOfx(OFX('<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261104120000<TRNAMT>-5.75<FITID>1<NAME>STARBUCKS &amp; CO</STMTTRN>'))![0]
  if (f.kind !== 'account') throw new Error('not read')
  expect(f.account).toEqual({ id: 'chase-card-9876', source: 'chase', last4: '9876', card: true })
  expect(f.info).toMatchObject({ from: '2026-11-01', to: '2026-11-30' })
  expect(f.txns[0]).toMatchObject({ text: 'STARBUCKS & CO', amount: -575, balance: -32010 })
  expect(JSON.stringify(f)).not.toContain('40000000')
  expect(accountName(f.account)).toBe('Chase card ending 9876')
})

it('does not count a payment twice when it comes in both kinds of file', () => {
  const ofx = readOfx(OFX('<STMTTRN><DTPOSTED>20261104<TRNAMT>-5.75<NAME>STARBUCKS</STMTTRN>'))!
  const state = addRead({ ...EMPTY_MONEY, region: 'us' }, ofx)
  const csv = readUsTable('Transaction Date,Post Date,Description,Category,Type,Amount,Memo\n11/03/2026,11/04/2026,STARBUCKS,Food,Sale,-5.75,\n11/20/2026,11/21/2026,EXAMPLE,Food,Sale,-9.00,')!
  const both = addRead(state, fitRead(state, csv))
  expect([both.accounts.length, both.txns.map((t) => t.amount)]).toEqual([1, [-575, -900]])
  expect(addRead(both, fitRead(both, csv)).txns).toHaveLength(2)
})

describe('broker files', () => {
  it('Fidelity: accounts in one file, retirement kept apart', () => {
    const f = readPositions('Account Number,Account Name,Symbol,Description,Quantity,Last Price,Last Price Change,Current Value,Today\'s Gain/Loss Dollar,Percent Of Account,Cost Basis Total,Average Cost Basis,Type\nX1,Individual,AAPL,APPLE INC,10,$250.00,+$1.00,$2500.00,+$10.00,50%,$1500.00,$150.00,Cash\nX2,ROTH IRA,AAPL,APPLE INC,2,$250.00,+$1.00,$500.00,+$2.00,10%,$300.00,$150.00,Cash\nX1,Individual,SPAXX**,HELD IN MONEY MARKET,,,,$75.50,,,,,Cash\n\n"Date downloaded Jan-02-2027 9:00 a.m ET"', 'Portfolio_Positions_Jan-02-2027.csv', '2027-03-01')![0]
    if (f.kind !== 'holdings') throw new Error('not read')
    expect([f.holdings.source, f.holdings.asOf]).toEqual(['fidelity', '2027-01-02'])
    expect(f.holdings.items.map((i) => [i.isin, i.name, i.kind, i.units, i.value, i.cost])).toEqual([
      ['AAPL', 'Apple', 'share', 10, 250000, 150000],
      ['AAPL@IRA', 'Apple (retirement)', 'share', 2, 50000, 30000],
      ['CASH', 'Cash and money market', 'fund', 75.5, 7550, undefined],
    ])
  })
  it('Schwab: one file an account', () => {
    const f = readPositions('"Positions for account Individual ...123 as of 04:05 PM ET, 2026/12/31"\n\n"Symbol","Description","Qty (Quantity)","Price","Price Chng $ (Price Change $)","Mkt Val (Market Value)","Cost Basis","Security Type"\n"SWTSX","SCHWAB TOTAL STOCK MARKET INDEX","100","$90.00","$0.10","$9,000.00","$7,000.00","Mutual Fund"\n"Account Total","--","--","--","--","$9,000.00","$7,000.00","--"', 'x.csv', '2027-03-01')![0]
    if (f.kind !== 'holdings') throw new Error('not read')
    expect(f.holdings).toMatchObject({ source: 'schwab', asOf: '2026-12-31', place: '123', items: [{ isin: 'SWTSX', kind: 'fund', value: 900000, cost: 700000 }] })
  })
  it('trades', () => {
    const t = readUsTrades('Run Date,Account,Action,Symbol,Description,Type,Quantity,Price ($),Commission ($),Amount ($)\n01/05/2026,Individual,YOU BOUGHT EXAMPLE,AAPL,APPLE INC,Cash,10,150,,-1500\n06/05/2026,Individual,YOU SOLD EXAMPLE,AAPL,APPLE INC,Cash,-4,200,,800\n06/06/2026,Individual,DIVIDEND RECEIVED,AAPL,APPLE INC,Cash,,,,5')!
    expect(t.map((x) => [x.date, x.units, x.amount])).toEqual([['2026-01-05', 10, 150000], ['2026-06-05', -4, -80000]])
  })
})
