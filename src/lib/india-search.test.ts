import { describe, expect, it } from 'vitest'
import { getCatalogPrograms, getCatalogTransferPartners } from '@/lib/catalog'
import { hasActiveIndiaTransfers } from '@/lib/india-search'

const programs = [
  { id: 'in-bank', geography: 'IN', type: 'transferable_points' },
  { id: 'us-bank', geography: 'US', type: 'transferable_points' },
  { id: 'in-air', geography: 'IN', type: 'airline_miles' },
]

describe('hasActiveIndiaTransfers', () => {
  it('is false when every India bank row is inactive', () => {
    expect(hasActiveIndiaTransfers(programs, [{ from_program_id: 'in-bank', is_active: false }])).toBe(false)
  })

  it('ignores active rows from US banks and from non-bank programs', () => {
    expect(
      hasActiveIndiaTransfers(programs, [
        { from_program_id: 'us-bank', is_active: true },
        { from_program_id: 'in-air', is_active: true },
      ]),
    ).toBe(false)
  })

  it('is true once an India bank has an active row', () => {
    expect(hasActiveIndiaTransfers(programs, [{ from_program_id: 'in-bank', is_active: true }])).toBe(true)
  })

  it('is false for the shipped catalog while India transfers are unverified', () => {
    expect(hasActiveIndiaTransfers(getCatalogPrograms({ includeInactive: true }), getCatalogTransferPartners())).toBe(false)
  })

  it('keeps every shipped India bank row hidden with the unverified note', () => {
    const indiaBanks = new Set(
      getCatalogPrograms({ includeInactive: true })
        .filter((p) => (p as { geography?: string }).geography === 'IN' && p.type === 'transferable_points')
        .map((p) => p.id),
    )
    const rows = getCatalogTransferPartners({ includeInactive: true }).filter((r) => indiaBanks.has(r.from_program_id))
    expect(rows).toHaveLength(9)
    for (const row of rows) {
      expect(row.is_active).toBe(false)
      expect(row.notes).toBe("Unverified: hidden 2026-12-10 until confirmed on the bank's own page")
    }
  })
})
