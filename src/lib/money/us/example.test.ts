import { expect, it } from 'vitest'
import { buildMoney } from '../model'
import { netWorth } from '../own'
import { buildPortfolio } from '../portfolio'
import { thisMonth } from '../month-plan'
import { lifetime } from '../trades'
import { usExampleInside, usExampleMoney } from './example'

const TODAY = '2026-12-18'
const state = usExampleMoney(TODAY)
const money = buildMoney(state)

it('tells a whole American story', () => {
  const p = buildPortfolio(state)!
  expect(money.months).toHaveLength(13)
  for (const m of money.months.slice(0, 12)) {
    expect(m.in).toBeGreaterThan(4500_00)
    // The card's bill is not counted beside what it paid for.
    expect(m.categories.some((c) => c.id === 'card')).toBe(false)
    expect(m.kept).toBeGreaterThan(-800_00)
  }
  expect(money.trips.map((t) => t.name)).toEqual(['Lisbon', 'Austin', 'Tokyo and Kyoto'])
  expect(money.repeats.map((r) => r.name)).toEqual(expect.arrayContaining(['Netflix', 'Fidelity']))
  expect(p.total).toBeGreaterThan(30_000_00)
  expect(lifetime(p, state.trades)!.known.size).toBeGreaterThan(12)
  const worth = netWorth(money, p, state.own, 'us')!
  expect(worth.owes.map((o) => o.name)).toEqual(['Student loan', 'Credit card'])
  expect(thisMonth(money, null, {}, TODAY, 'us')!.left).not.toBe(0)
  const other = money.rows.filter((r) => r.category === 'other')
  expect([...new Set(other.map((r) => r.text))]).toEqual(['TRAM 28 LISBON'])
  expect(Object.keys(usExampleInside(TODAY).funds)).toHaveLength(3)
})
