import { expect, it } from 'vitest'
import { buildPortfolio } from '../portfolio'
import { lifetime } from '../trades'
import { usExampleMoney } from './example'
import { gainsTaxUs } from './rules'
import { usTaxToday } from './tax-today'

const TODAY = '2026-12-18'
const state = usExampleMoney(TODAY)
const p = buildPortfolio(state)!
const l = lifetime(p, state.trades)!

it('splits gains by how long they were held, and taxes them on top of pay', () => {
  const t = usTaxToday(p, l, TODAY, 85_000_00, 'single')
  const held = [...l.known.values()].filter((k) => k.key !== 'EXGLD').reduce((n, k) => n + k.value - k.cost, 0)
  expect(Math.abs(t.long + t.short - held)).toBeLessThan(200)
  expect(t.long).toBeGreaterThan(t.short)
  expect(t.metals).toBeGreaterThan(0)
  expect(t.sheltered).toBe(0)
  expect(t.tax).toBeGreaterThan(0)
  // Low pay leaves room in the 0% band.
  expect(usTaxToday(p, l, TODAY, 20_000_00, 'joint').tax).toBeLessThan(t.tax)
})

it('leaves out what is held in an IRA', () => {
  const inIra = { ...p, positions: p.positions.map((x) => ({ ...x, key: `${x.key}@IRA` })) }
  const t = usTaxToday(inIra, l, TODAY, 85_000_00, 'single')
  expect([t.long, t.short, t.tax]).toEqual([0, 0, 0])
  expect(t.sheltered).toBe(p.positions.reduce((n, x) => n + x.value, 0))
})

it('counts a gain without days as long-term', () => {
  const x = p.positions[0]
  const only = { ...p, positions: [x] }
  const known = new Map([[x.key, { key: x.key, cost: x.value - 10_000_00, value: x.value, undated: true, taken: 0, first: '', rate: null, lots: [], sales: [] }]])
  const t = usTaxToday(only, { ...l, known }, TODAY, 85_000_00, 'single')
  expect(t.undated).toBe(10_000_00)
  expect(t.tax).toBe(gainsTaxUs(10_000_00, 0, 85_000_00, 'single'))
})
