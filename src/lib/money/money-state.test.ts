import { describe, expect, it } from 'vitest'
import { buildMoney } from './model'
import { addRead, EMPTY_MONEY, sanitizeMoney } from './money-state'
import type { ReadStatement } from './types'

const cas = (asOf: string, value: number): ReadStatement => ({ kind: 'holdings', holdings: { source: 'nsdl', asOf, items: [{ isin: 'INF000EX0001', name: 'Example Fund', kind: 'fund', units: 1, value }], printed: null } })

describe('holdings over time', () => {
  it('lists the latest and keeps the total of each, whatever order they are read in', () => {
    const s = addRead(EMPTY_MONEY, [cas('2026-10-31', 300), cas('2026-06-30', 100), cas('2026-07-31', 200), cas('2026-07-31', 200)])
    const { holdings } = buildMoney(s)
    expect(holdings).toMatchObject({ asOf: '2026-10-31', total: 300 })
    expect(holdings!.history).toEqual([{ asOf: '2026-06-30', total: 100 }, { asOf: '2026-07-31', total: 200 }, { asOf: '2026-10-31', total: 300 }])
    expect(sanitizeMoney(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })

  it('starts from the latest list when an older save has no totals', () => {
    const { worth, ...old } = addRead(EMPTY_MONEY, [cas('2026-10-31', 300)])
    expect(sanitizeMoney(old).worth).toEqual(worth)
  })
})
