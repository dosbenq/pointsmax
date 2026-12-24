import { describe, expect, it } from 'vitest'
import { exampleMoney } from './example'
import { buildMoney } from './model'
import { flowOf, payday } from './payday'
import { buildPortfolio } from './portfolio'

const s = exampleMoney('2026-12-22')
const money = buildMoney(s)
const p = buildPortfolio(s)!

describe('payday', () => {
  const d = payday(money, p)!
  it('counts the market’s months in days of pay', () => {
    expect(d.pay).toBe(158_000_00)
    const grew = d.months.reduce((n, m) => n + (m.grew ?? 0), 0)
    expect(d.days).toBeCloseTo(grew / (d.pay / 30))
  })

  it('leaves a month unknown when the statement before it is missing', () => {
    const without = buildPortfolio({ holdings: s.holdings.filter((h) => !h.asOf.startsWith('2026-05')) })!
    const months = new Map(payday(money, without)!.months.map((m) => [m.month, m.grew]))
    expect(months.get('2026-05')).toBeNull()
    expect(months.get('2026-06')).toBeNull()
    expect(months.get('2026-07')).not.toBeNull()
  })

  it('needs both kinds of statement', () => {
    expect(payday(money, null)).toBeNull()
    expect(payday(buildMoney({ ...s, txns: [] }), p)).toBeNull()
  })
})

describe('where the money went', () => {
  it('sends out exactly what came in', () => {
    for (const months of [['2026-05'], ['2026-08', '2026-09'], money.months.map((m) => m.month)]) {
      const f = flowOf(money, p, months)
      const sum = (list: { amount: number }[]) => list.reduce((n, x) => n + x.amount, 0)
      expect(sum(f.out)).toBe(sum(f.in))
      expect(new Set(f.out.map((x) => x.name)).size).toBe(f.out.length)
    }
  })

  it('says what was bought and what it is worth now', () => {
    const f = flowOf(money, p, ['2026-05'])
    expect(f.bought[0].paid).toBeGreaterThanOrEqual(f.bought.at(-1)!.paid)
    expect(f.bought.reduce((n, b) => n + b.paid, 0)).toBe(p.points.find((x) => x.month === '2026-05')!.moves.reduce((n, m) => n + Math.max(0, m.added), 0))
  })

  it('draws on what was there before when more went out than came in', () => {
    const lean = buildMoney({ ...s, txns: s.txns.filter((t) => t.amount < 0) })
    const f = flowOf(lean, p, ['2026-05'])
    expect(f.in.at(-1)).toMatchObject({ id: 'before' })
  })
})
