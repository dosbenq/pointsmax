import { describe, expect, it } from 'vitest'
import { exampleMoney } from './example'
import { buildCalendar, buildMoney } from './model'
import { sanitizeMoney } from './money-state'

describe('the example year', () => {
  // The year on the statements; what was added by hand this month has its own tests (month-plan.test.ts).
  const state = { ...exampleMoney('2026-12-22'), typed: [] }
  const money = buildMoney(state)

  it('is twelve whole months ending before today, the same every time', () => {
    expect([money.first, money.last, money.months.length]).toEqual(['2025-12-01', '2026-11-30', 12])
    expect({ ...exampleMoney('2026-12-31'), typed: [] }).toEqual(state)
    expect(sanitizeMoney(state)).toEqual(state)
  })

  it('shows every part of the page', () => {
    expect(money.trips.map((t) => t.name)).toEqual(['Bangkok', 'Singapore', 'Paris and Zurich'])
    expect(money.repeats.length).toBeGreaterThanOrEqual(5)
    expect(money.repeats.some((r) => r.change > 0 && r.category === 'subscriptions')).toBe(true)
    expect(money.holdings?.items.length).toBe(21)
    expect(money.facts.favourite && money.facts.weekday && money.facts.lightest).toBeTruthy()
    expect(money.months.every((m) => m.in > 0 && m.invested > 0)).toBe(true)
    const c = buildCalendar(money, state.limit!)
    expect(c.now).toBeGreaterThan(5)
    expect(c.best).toBeGreaterThan(c.now)
  })

  it('puts no real account or fund in it', () => {
    expect(state.accounts.map((a) => a.last4)).toEqual(['0001', '0002'])
    expect(state.holdings[0].items.every((i) => i.name.startsWith('Example'))).toBe(true)
  })
})
