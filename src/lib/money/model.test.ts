import { describe, expect, it } from 'vitest'
import { buildCalendar, buildMoney, isPartMonth, monthToShow, suggestLimit } from './model'
import { addRead, EMPTY_MONEY, sanitizeMoney, type MoneyState } from './money-state'
import type { ReadStatement, Txn } from './types'

const rs = (n: number) => Math.round(n * 100)
let n = 0
function statement(account: string, from: string, to: string, rows: [string, string, number][]): ReadStatement {
  const txns: Txn[] = rows.map(([date, text, amount]) => ({ id: `t${n++}`, account, date, text, amount: rs(amount), balance: null }))
  return { kind: 'account', account: { id: account, source: account.split('-')[0] as 'hdfc', last4: account.split('-')[1] }, info: { id: `${account}${from}`, account, from, to, rows: rows.length, adds: true }, txns }
}
const months = ['2026-08', '2026-09', '2026-10', '2026-11']
const state: MoneyState = addRead(EMPTY_MONEY, [
  ...months.map((m, i) =>
    statement('hdfc-1111', `${m}-01`, `${m}-28`, [
      [`${m}-01`, 'NEFT CR-CITI0000002-ACME CORP-N1', 100000],
      [`${m}-02`, 'IMPS-1-RENT-UTIB-FLAT RENT', -30000],
      [`${m}-03`, 'NEFT-TO MY OTHER BANK', -20000],
      [`${m}-05`, 'ACH D- INDIAN CLEARING CORP-1', -10000],
      [`${m}-07`, 'ME DC SI 1 NETFLIX', i === 3 ? -649 : -499],
      [`${m}-10`, 'UPI-SWIGGY-SWIGGY@YBL-1', -400 - i * 100],
      [`${m}-12`, 'UPI-SWIGGY-SWIGGY@YBL-2', -200],
    ]),
  ),
  ...months.map((m) => statement('axis-2222', `${m}-01`, `${m}-28`, [[`${m}-04`, 'NEFT/A PERSON', 20000]])),
])

describe('the money model', () => {
  const money = buildMoney(state)
  const november = money.months.at(-1)!

  it('counts a transfer between two of your accounts as neither in nor out', () => {
    expect(money.rows.filter((r) => r.category === 'moved')).toHaveLength(8)
    expect(november.in).toBe(rs(100000))
  })

  it('opens on the latest whole month, not one that has just begun', () => {
    expect(monthToShow(money)?.month).toBe('2026-11')
    const begun = buildMoney(addRead(state, [statement('hdfc-1111', '2026-12-01', '2026-12-05', [['2026-12-02', 'IMPS-1-RENT-UTIB-FLAT RENT', -30000]])]))
    expect([monthToShow(begun)?.month, isPartMonth(begun, '2026-12'), isPartMonth(begun, '2026-11')]).toEqual(['2026-11', true, false])
    expect(monthToShow(buildMoney(EMPTY_MONEY))).toBeUndefined()
  })

  it('finds the salary by its monthly rhythm', () => {
    expect(money.rows.filter((r) => r.category === 'salary').map((r) => r.date)).toEqual(months.map((m) => `${m}-01`))
  })

  it('adds a month up: what came in is what went out plus what was kept', () => {
    expect(november).toMatchObject({ month: '2026-11', planned: rs(30649), everyday: rs(900), out: rs(31549), invested: rs(10000), kept: rs(68451) })
    expect(november.in).toBe(november.out + november.kept)
    expect(november.categories.reduce((a, c) => a + c.spent, 0)).toBe(november.out)
    const food = november.categories.find((c) => c.id === 'food')!
    expect(food).toMatchObject({ spent: rs(900), count: 2, usual: rs(700) })
  })

  it('finds what repeats every month, its next date and a price that went up', () => {
    expect(money.repeats.map((r) => r.name)).toEqual(['Rent', 'Mutual fund SIP', 'Netflix'].map((x) => expect.stringContaining(x)))
    expect(money.repeats.find((r) => r.name === 'Netflix')).toMatchObject({ amount: rs(649), change: rs(150), next: '2026-12-07' })
  })

  it("lets the reader's own category win, for every payment to the same place", () => {
    const key = money.rows.find((r) => r.payee.name === 'Swiggy')!.payee.key
    const changed = buildMoney({ ...state, categories: { [key]: 'groceries' } })
    expect(changed.rows.filter((r) => r.payee.name === 'Swiggy').every((r) => r.category === 'groceries')).toBe(true)
    expect(changed.months.at(-1)!.out).toBe(november.out)
  })

  it('undoes a payment that was sent back', () => {
    const back = buildMoney(addRead(state, [statement('axis-2222', '2026-11-29', '2026-11-30', [['2026-11-29', 'IMPS/P2A/5301/SOMEONE NEW', -100], ['2026-11-30', 'IMPS REVERSAL/5301/SOMEONE NEW', 100]])]))
    expect([back.months.at(-1)!.in, back.months.at(-1)!.out]).toEqual([november.in, november.out])
  })

  it('takes a refund off what was spent', () => {
    const refunded = buildMoney(addRead(state, [statement('hdfc-1111', '2026-11-29', '2026-11-30', [['2026-11-29', 'UPI-SWIGGY-SWIGGY@YBL-REFUND', 700]])]))
    expect(refunded.months.at(-1)!.everyday).toBe(rs(200))
    expect(refunded.months.at(-1)!.in).toBe(rs(100000))
  })

  it('finds trips from card payments made there, and not from UPI or online names', () => {
    const trip = addRead(state, [
      statement('hdfc-1111', '2026-11-15', '2026-11-28', [
        ['2026-11-15', 'POS 416021XXXXXX1234 7-ELEVEN BANGKOK', -300],
        ['2026-11-18', 'POS 416021XXXXXX1234 SIAM CENTER BANGKOK', -2500],
        ['2026-11-20', 'POS 416021XXXXXX1234 CAFE SINGAPORE', -100],
        ['2026-11-21', 'UPI-DUBAI BAZAAR-1', -100],
        ['2026-11-22', 'UPI-DUBAI BAZAAR-2', -100],
      ]),
    ])
    expect(buildMoney(trip).trips.map((t) => [t.stops[0].id, t.from, t.to, t.spent])).toEqual([['BKK', '2026-11-15', '2026-11-18', rs(2800)]])
  })
})

describe('the everyday limit', () => {
  const money = buildMoney(state)

  it('suggests a limit that is mostly kept already', () => {
    expect(suggestLimit(money)).toBe(rs(100))
  })

  it('marks each day, counts the run and leaves unread days alone', () => {
    const c = buildCalendar(money, rs(500), 20)
    const at = (day: string) => c.weeks.flat().find((d) => d?.day === day)
    expect(at('2026-11-10')).toMatchObject({ state: 'over', spent: rs(700) })
    expect(at('2026-11-12')).toMatchObject({ state: 'well', spent: rs(200) })
    // Rent and investing are decided ahead: they never break a day.
    expect(at('2026-11-02')).toMatchObject({ state: 'nothing' })
    expect(at('2026-10-30')).toMatchObject({ state: 'unread' })
    expect(c.now).toBe(18)
    expect(c.weeks).toHaveLength(20)
    expect(c.weeks.every((w) => w.length === 7)).toBe(true)
  })
})

describe('what is kept in the browser', () => {
  it('adds a statement once, however often it is read', () => {
    const one = statement('hdfc-9999', '2026-11-01', '2026-11-30', [['2026-11-02', 'UPI-X', -10]])
    const twice = addRead(addRead(EMPTY_MONEY, [one]), [one])
    expect([twice.accounts.length, twice.statements.length, twice.txns.length]).toEqual([1, 1, 1])
  })

  it('survives a round trip, and anything else in its place', () => {
    expect(sanitizeMoney(JSON.parse(JSON.stringify(state)))).toEqual(state)
    for (const bad of [null, 'x', 7, { txns: [{ id: 1 }], categories: { A: 'nonsense' }, limit: -5 }]) expect(sanitizeMoney(bad)).toEqual(EMPTY_MONEY)
  })
})
