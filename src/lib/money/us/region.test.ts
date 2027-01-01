import { describe, expect, it } from 'vitest'
import { matters } from '../attention'
import { buildMoney } from '../model'
import { addRead, emptyMoney, sanitizeMoney } from '../money-state'
import { netWorth } from '../own'
import { snapshots } from '../portfolio'
import { readQuick } from '../quick-add'
import { comingUp } from '../savings'
import { spotIn, stopsIn } from '../trips'
import { readUsTable } from './files'

const quick = (t: string) => {
  const d = readQuick(t, '2026-12-18', {}, 'us')
  return d && [d.name, d.amount, d.category, d.date]
}

describe('typing a payment', () => {
  it.each([
    ['12.50 lunch', ['Lunch', -1250, 'food', '2026-12-18']],
    ['$40 gas 12/3', ['Gas', -4000, 'transport', '2026-12-03']],
    ['1.2k rent Dec 1', ['Rent', -120000, 'home', '2026-12-01']],
    ['+2400 paycheck yesterday', ['Paycheck', 240000, 'salary', '2026-12-17']],
    ['starbucks 6', ['Starbucks', -600, 'food', '2026-12-18']],
  ])('%s', (t, out) => expect(quick(t)).toEqual(out))
  it('reads a card alert', () => {
    expect(quick('Chase: You made a $12.40 transaction with EXAMPLE DINER on Dec 15, 2026 at 1:20 PM ET.')).toEqual(['Example Diner', -1240, 'food', '2026-12-15'])
  })
})

describe('cards and the bank', () => {
  const bank = 'Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #\nDEBIT,11/10/2026,CHASE CREDIT CRD AUTOPAY PPD ID: 1,-400.00,ACH_DEBIT,600.00,,\nCREDIT,11/03/2026,EXAMPLE CORP PAYROLL,1000.00,ACH_CREDIT,1000.00,,'
  const card = 'Transaction Date,Post Date,Description,Category,Type,Amount,Memo\n11/03/2026,11/04/2026,EXAMPLE DINER,Food,Sale,-60.00,\n11/10/2026,11/10/2026,Payment Thank You-Mobile,,Payment,400.00,'
  const only = addRead(emptyMoney('us'), readUsTable(bank, 'Chase1111.csv')!)
  it('a bill with no list behind it is spending', () => expect(buildMoney(only).months[0]).toMatchObject({ planned: 40000, in: 100000 }))
  it('with the card on file, the bill is a move and the purchases are the spending', () => {
    const both = buildMoney(addRead(only, readUsTable(card, 'Chase2222.csv')!))
    expect(both.months[0]).toMatchObject({ out: 6000, everyday: 6000, in: 100000 })
  })
  it('what a card owes is owed', () => {
    const s = addRead(only, readUsTable(card, 'Chase2222.csv')!)
    s.txns = s.txns.map((t) => (t.account === 'chase-card-2222' && t.amount > 0 ? { ...t, balance: -25000 } : t))
    expect(netWorth(buildMoney(s), null, [], 'us')).toMatchObject({ total: 35000, owes: [{ name: 'Credit card', value: 25000 }] })
  })
})

it('adds up several brokers, and carries a quiet one forward', () => {
  const h = (source: 'fidelity' | 'schwab', asOf: string, value: number) => ({ source, asOf, printed: null, items: [{ isin: 'VTI', name: 'Example', kind: 'fund' as const, units: 1, value }] })
  const state = { ...emptyMoney('us'), holdings: [h('fidelity', '2026-10-31', 100), h('schwab', '2026-10-31', 50), h('fidelity', '2026-11-30', 120)] }
  expect(snapshots(state).map((s) => [s.month, s.items.reduce((n, i) => n + i.value, 0)])).toEqual([['2026-10', 150], ['2026-11', 170]])
  expect(buildMoney(state).holdings?.total).toBe(170)
})

it('finds American towns by their state, and other countries still', () => {
  const at = (t: string) => spotIn(t, 'us')?.name ?? null
  expect([at('EXAMPLE DINER AUSTIN TX'), at('EXAMPLE DINER PARIS TX'), at('CAFE EXAMPLE PARIS'), at('EXAMPLE PORTLAND ME'), at('AMAZON.COM SEATTLE WA')]).toEqual(['Austin', null, 'Paris', 'Portland', null])
  expect(stopsIn('Austin, TX').map((s) => s.id)).toEqual(['840:Austin TX'])
  expect(spotIn('POS EXAMPLE AUSTIN TX')?.id).not.toBe('840:Austin TX')
})

it('knows American tax days, and moves them off a weekend', () => {
  expect(comingUp([], [], '2027-03-20', 'us').map((c) => c.on)).toEqual(['2027-04-15'])
  expect(comingUp([], [], '2028-01-01', 'us').map((c) => c.on)).toEqual(['2028-01-18'])
})

it('an older save stays Indian, and a saved region stays', () => {
  expect(sanitizeMoney({ v: 2 }).region).toBe('in')
  expect(sanitizeMoney({ ...emptyMoney('us') }).region).toBe('us')
  expect(matters(emptyMoney('us'), buildMoney(emptyMoney('us')), '2026-12-18')).toEqual([])
})
