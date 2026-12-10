import { describe, expect, it } from 'vitest'
import {
  getCatalogCards,
  getCatalogPrograms,
  getCatalogTransferPartners,
} from './index'

const all = { includeInactive: true } as const

function expectUnique(values: string[], label: string) {
  const dupes = values.filter((value, index) => values.indexOf(value) !== index)
  expect(dupes, `duplicate ${label}`).toEqual([])
}

describe('catalog integrity', () => {
  const programs = getCatalogPrograms(all)
  const programIds = new Set(programs.map((program) => program.id))
  const cards = getCatalogCards(all)

  it('has unique ids and slugs', () => {
    expectUnique(programs.map((p) => p.id), 'program ids')
    expectUnique(programs.map((p) => p.slug), 'program slugs')
    expectUnique(cards.map((c) => c.id), 'card ids')
    expectUnique(getCatalogTransferPartners(all).map((t) => t.id), 'transfer partner ids')
  })

  it('resolves every reference', () => {
    for (const card of cards) expect(programIds, `card ${card.name}`).toContain(card.program_id)
    for (const partner of getCatalogTransferPartners(all)) {
      expect(programIds, `partner ${partner.id} from`).toContain(partner.from_program_id)
      expect(programIds, `partner ${partner.id} to`).toContain(partner.to_program_id)
    }
  })

  it('filters programs and cards by region, keeping global programs everywhere', () => {
    const us = getCatalogPrograms({ geography: 'US' })
    const india = getCatalogPrograms({ geography: 'IN' })
    expect(us.some((p) => p.slug === 'chase-ur')).toBe(true)
    expect(us.some((p) => p.slug === 'hdfc-millennia')).toBe(false)
    expect(india.some((p) => p.slug === 'hdfc-millennia')).toBe(true)
    expect(india.some((p) => p.slug === 'flying-blue')).toBe(true)
    expect(getCatalogCards({ geography: 'IN' }).every((c) => c.geography === 'IN')).toBe(true)
  })
})
