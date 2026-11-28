import { describe, expect, it } from 'vitest'
import { getCatalogPrograms } from '@/lib/catalog'
import { buildTransferOptions } from '@/lib/transfer-options'
import { SCENARIOS } from './scenarios'

describe('design preview scenarios', () => {
  const ids = new Set(getCatalogPrograms({ includeInactive: false }).map((p) => p.id))

  it('use real catalog programs', () => {
    for (const scenario of Object.values(SCENARIOS)) {
      for (const entry of scenario.wallet) expect(ids.has(entry.program_id)).toBe(true)
    }
  })

  it('cover many airlines, exactly one, and none', () => {
    const count = (id: keyof typeof SCENARIOS) =>
      buildTransferOptions(SCENARIOS[id].wallet, SCENARIOS[id].region === 'in' ? 'IN' : 'US').length
    expect(count('many')).toBeGreaterThan(10)
    expect(count('one')).toBe(1)
    expect(count('none')).toBe(0)
    expect(count('india')).toBeGreaterThan(0)
  })
})
