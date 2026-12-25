import { describe, expect, it } from 'vitest'
import { lockBackup, openBackup } from './backup'
import { exampleMoney } from './example'
import { exampleInside } from './example-holdings'
import { lookInside } from './inside'
import { buildMoney } from './model'
import { sanitizeMoney } from './money-state'
import { goalProgress, growing, netWorth, usualMonth } from './own'
import { buildPortfolio } from './portfolio'
import { comingUp, investedMonths, payouts, shortAccounts } from './savings'

const TODAY = '2026-12-22'
const s = exampleMoney(TODAY)
const money = buildMoney(s)
const p = buildPortfolio(s)!

describe('months invested', () => {
  const i = investedMonths(p, money)!
  const month = (m: string) => i.years.flatMap((y) => y.months).find((x) => x?.month === m)

  it('marks each month as put in, nothing, or not known', () => {
    expect(i.years.map((y) => y.year)).toEqual(['2023', '2024', '2025', '2026'])
    expect(Math.round(month('2026-10')!.put! / 1000_00)).toBe(25)
    expect(month('2025-08')!.put).toBe(0)
    expect(month('2024-01')!.put).toBeNull()
    expect(i.recent).toEqual({ did: 12, of: 12 })
  })

  it('says what a month’s purchases are worth now', () => {
    const jan = month('2025-01')!
    expect(jan.bought.reduce((n, b) => n + b.amount, 0)).toBe(jan.put)
    expect(jan.bought.reduce((n, b) => n + b.now, 0)).toBeGreaterThan(jan.put!)
  })

  it('goes by the bank when there are no holdings', () => {
    expect(investedMonths(null, money)!.recent.did).toBe(12)
  })
})

describe('coming up', () => {
  it('lists what repeats, a deposit that ends and the next tax date, in order and within six weeks', () => {
    const list = comingUp(money.repeats, s.own, '2026-12-10')
    expect(list.map((c) => c.on)).toEqual([...list.map((c) => c.on)].sort())
    expect(list.find((c) => c.kind === 'tax')).toMatchObject({ on: '2026-12-15', amount: null })
    expect(list.find((c) => c.kind === 'matures')).toMatchObject({ amount: 100000_00 })
    expect(list.every((c) => c.on >= '2026-12-10' && c.on <= '2027-01-21')).toBe(true)
  })

  it('warns only when a balance cannot cover what leaves it', () => {
    expect(shortAccounts(money)).toEqual([])
    const poor = { ...money, accounts: money.accounts.map((a) => ({ ...a, balance: 10_00 })), rows: money.rows.filter((r) => r.amount < 0) }
    expect(shortAccounts(poor).length).toBeGreaterThan(0)
  })

  it('adds up what the bank paid', () => {
    expect(payouts(money)!.total).toBe(money.rows.filter((r) => r.category === 'interest').reduce((n, r) => n + r.amount, 0))
  })
})

describe('net worth and goals', () => {
  it('adds what is owned and takes away what is owed', () => {
    const w = netWorth(money, p, s.own)!
    expect(w.total).toBe(p.total + money.accounts.reduce((n, a) => n + a.balance!, 0) + 612000_00 + 284000_00 + 100000_00 - 186000_00)
    expect(netWorth(buildMoney({ ...s, txns: [], accounts: [], statements: [] }), null, [])).toBeNull()
  })

  it('counts a cushion in months of real spending, and a dated goal in rupees a month', () => {
    const [cushion, home] = s.goals.map((g) => goalProgress(g, money, p, s.own, TODAY)!)
    expect(cushion.needs).toBe(usualMonth(money)! * 6)
    expect(cushion.months).toBeCloseTo(cushion.has / usualMonth(money)!)
    expect(home.monthly! * 39).toBeGreaterThanOrEqual(home.needs - home.has)
  })

  it('grows by the year', () => {
    expect(growing(1000, 0, 2, 0.1)).toEqual([1000, 1100, 1210])
    expect(growing(0, 100, 1, 0)).toEqual([0, 1200])
  })
})

describe('inside the funds', () => {
  it('adds a company up across shares and funds, and says what it cannot see', () => {
    const x = lookInside(p, exampleInside(TODAY))!
    expect(x.companies[0].ways).toBeGreaterThan(1)
    expect(x.sectors.reduce((n, k) => n + k.share, 0)).toBeCloseTo(1)
    expect(x.sizes.large + x.sizes.mid + x.sizes.small).toBeCloseTo(1)
    expect(x.unseen).toEqual([])
    expect(lookInside(p, { funds: {}, companies: {} })).toBeNull()
  })
})

describe('a backup', () => {
  it('opens with its password only, and holds nothing readable', async () => {
    const file = await lockBackup(s, 'correct horse')
    expect(file).not.toContain('Example')
    expect(await openBackup(file, 'correct horse')).toEqual({ ok: true, state: s })
    expect(await openBackup(file, 'wrong')).toEqual({ ok: false, why: 'password' })
    expect(await openBackup('{"a":1}', 'x')).toEqual({ ok: false, why: 'file' })
  })

  it('keeps every part of a save, and drops broken ones', () => {
    expect(sanitizeMoney(JSON.parse(JSON.stringify(s)))).toEqual(s)
    expect(sanitizeMoney({ ...s, own: [{ id: 'x' }], goals: [{}], trades: [{ id: 'y' }], targets: { nope: 5, gold: 500 } })).toMatchObject({ own: [], goals: [], trades: [], targets: {} })
  })
})

describe('an overdrawn account', () => {
  it('is money owed, not a negative thing owned', () => {
    const over = { ...money, accounts: money.accounts.map((a) => ({ ...a, balance: -50_000_00 })) }
    const worth = netWorth(over, p, [])!
    expect(worth.has.map((x) => x.kind)).toEqual(['portfolio'])
    expect(worth.owes).toMatchObject([{ kind: 'bank', value: 50_000_00 * over.accounts.length }])
    expect(worth.total).toBe(p.total - 50_000_00 * over.accounts.length)
  })
})
