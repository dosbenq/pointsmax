import { describe, expect, it } from 'vitest'
import { matters } from './attention'
import { exampleMoney } from './example'
import { buildMoney, monthToShow } from './model'
import { keptBy, thisMonth, usualByCategory, usualPlan } from './month-plan'
import { EMPTY_MONEY, sanitizeMoney, type MoneyState } from './money-state'
import type { Typed } from './quick-add'
import { readTable } from './table-file'

const today = '2026-12-21'
const pay = (date: string, rupees: number, more: Partial<Typed> = {}): Typed => ({ id: `${date}${rupees}`, date, name: 'Lunch', amount: -rupees * 100, category: 'food', ...more })
const plan = { income: 100000_00, bills: 40000_00, invest: 20000_00, everyday: 22000_00 }
const at = (state: MoneyState) => thisMonth(buildMoney(state), state.plan, state.caps, today)

describe('the month being lived in', () => {
  it('needs a plan or a usual month', () => expect(at(EMPTY_MONEY)).toBeNull())

  it('shares what is left over the days left, today included', () => {
    const m = at({ ...EMPTY_MONEY, plan, typed: [pay('2026-12-02', 9000), pay('2026-12-21', 2000), pay('2026-12-05', 30000, { category: 'home' }), pay('2026-11-30', 500)] })!
    expect(m).toMatchObject({ own: true, spent: 11000_00, left: 11000_00, daysLeft: 11, perDay: 1000_00, known: true, readTo: null })
    expect(m.days).toHaveLength(31)
    expect(keptBy(plan)).toBe(18000_00)
  })

  it('says so when it is over', () => expect(at({ ...EMPTY_MONEY, plan, typed: [pay('2026-12-02', 23000)] })).toMatchObject({ left: -1000_00, perDay: 0 }))

  it('goes by the usual month until a plan is set', () => {
    const state = { ...exampleMoney(today), typed: [] }
    const money = buildMoney(state)
    expect(usualPlan(money)).toMatchObject({ income: 158000_00, invest: 25000_00 })
    expect(at(state)).toMatchObject({ own: false, spent: 0, known: false })
    expect(Object.keys(usualByCategory(money))).toContain('food')
  })
})

describe('payments added by hand', () => {
  it('give way to the same payment on a statement', () => {
    const state = exampleMoney(today)
    const real = state.txns.findLast((t) => t.amount < -100_00 && /SWIGGY/.test(t.text))!
    const with_ = (typed: Typed[]) => buildMoney({ ...state, typed })
    const none = with_([])
    expect(with_([pay(real.date, -real.amount / 100)]).rows).toHaveLength(none.rows.length)
    expect(with_([pay(real.date, 123456)]).rows).toHaveLength(none.rows.length + 1)
  })

  it('do not turn this month into the month to show, or into the usual one', () => {
    const state = exampleMoney(today)
    const [with_, without] = [buildMoney(state), buildMoney({ ...state, typed: [] })]
    expect(with_.months.at(-1)!.month).toBe('2026-12')
    expect(monthToShow(with_)!.month).toBe('2026-11')
    expect(usualPlan(with_)).toEqual(usualPlan(without))
    expect(with_.months.at(-2)).toEqual(without.months.at(-1))
  })

  it('are kept, with the plan', () => {
    const state = { ...EMPTY_MONEY, plan, caps: { food: 5000_00 }, typed: [pay('2026-12-02', 90)], done: ['a'] }
    expect(sanitizeMoney(JSON.parse(JSON.stringify(state)))).toEqual(state)
    expect(sanitizeMoney({ plan: { income: 'x' }, caps: { nope: 1, food: -1 }, typed: [{ id: 1 }] })).toMatchObject({ plan: null, caps: {}, typed: [] })
  })
})

describe('worth a look', () => {
  it('asks what it cannot know, and lets it be put away', () => {
    const state = exampleMoney(today)
    const list = matters(state, buildMoney(state), today)
    expect(list.map((m) => m.kind)).toEqual(expect.arrayContaining(['salary', 'sort', 'dearer']))
    const rest = matters({ ...state, done: list.map((m) => m.id) }, buildMoney(state), today)
    // Another payment takes the place of the one put away; the rest are gone.
    expect(rest.every((m) => m.kind === 'sort' && !list.some((x) => x.id === m.id))).toBe(true)
  })

  it('says when the statements have fallen behind', () => {
    const state = exampleMoney('2026-10-21')
    expect(matters(state, buildMoney(state), today).map((m) => m.kind)).toContain('old')
  })
})

describe("a bank's own table file", () => {
  it('reads a CSV and checks it against its balances', () => {
    const csv = `HDFC Bank\nAccount No : 50100012345678\nDate,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance\n03/11/26,"UPI-SWIGGY-SWIGGY@YBL, LUNCH",0001,03/11/26,450.00,,"9,550.00"\n04/11/26,NEFT CR-ACME PVT LTD-SALARY,0002,04/11/26,,1000,10550\n05/11/26,UPI-UBER INDIA-UBER@YBL,0003,05/11/26,250.5,,10299.50\n`
    const [a] = readTable(csv, null)
    if (a.kind !== 'account') throw new Error('not read')
    expect(a.account).toMatchObject({ source: 'hdfc', last4: '5678' })
    expect(a.info.adds).toBe(true)
    expect(a.txns.map((t) => [t.date, t.amount])).toEqual([['2026-11-03', -450_00], ['2026-11-04', 1000_00], ['2026-11-05', -250_50]])
    expect(a.txns[0].text).toContain('SWIGGY')
  })

  it('reads tabs, ISO days and one signed column', () => {
    const [a] = readTable('Transaction Date\tDescription\tAmount\tDr/Cr\tBalance\n2026-11-03\tUPI/ZOMATO/1\t300\tDR\t10700\n2026-11-04 10:20\tNEFT SOMEONE\t1000\tCR\t11700\n', 'kotak')
    if (a.kind !== 'account') throw new Error('not read')
    expect(a.txns.map((t) => [t.date, t.amount])).toEqual([['2026-11-03', -300_00], ['2026-11-04', 1000_00]])
  })

  it('leaves other tables alone', () => expect(readTable('a,b,c,d\n1,2,3,4', null)).toEqual([{ kind: 'unknown' }]))
})
