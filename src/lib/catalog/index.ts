/**
 * Reference data ("the rules"): programs, cards and transfer partners.
 *
 * These live as versioned JSON in src/data/catalog and ship with the build,
 * so public pages work even when the database is down.
 * IDs are the original database UUIDs; saved balances and affiliate clicks
 * reference them, so never change an existing ID. To update a value, edit the
 * JSON file and open a PR (the catalog tests check every reference).
 */
import cardsData from '@/data/catalog/cards.json'
import programsData from '@/data/catalog/programs.json'
import transferPartnersData from '@/data/catalog/transfer-partners.json'
import type { Card, Program, TransferPartner } from '@/types/database'

/** Production cards carry only the core columns; optional content fields stay unset. */
export type CatalogCard = Omit<Card, 'image_url'> & { image_url?: string | null }

const programs = programsData as Program[]
const cards = cardsData as CatalogCard[]
const transferPartners = transferPartnersData as TransferPartner[]

const programsById = new Map(programs.map((program) => [program.id, program]))
const programsBySlug = new Map(programs.map((program) => [program.slug, program]))

/** 'US' | 'IN' as stored on programs and cards; 'global' programs belong to every region. */
export type CatalogGeography = 'US' | 'IN'

function inGeography(geography: string | null | undefined, target: CatalogGeography | null | undefined): boolean {
  if (!target) return true
  const value = (geography ?? 'global').toLowerCase()
  return value === 'global' || value === target.toLowerCase()
}

export function getCatalogPrograms(options: { geography?: CatalogGeography | null; includeInactive?: boolean } = {}): Program[] {
  return programs.filter((program) =>
    (options.includeInactive || program.is_active) && inGeography(program.geography, options.geography),
  )
}

export function getCatalogProgramById(id: string): Program | null {
  return programsById.get(id) ?? null
}

export function getCatalogProgramBySlug(slug: string): Program | null {
  return programsBySlug.get(slug) ?? null
}

export function getCatalogCards(options: { geography?: CatalogGeography | null; includeInactive?: boolean } = {}): CatalogCard[] {
  return cards.filter((card) =>
    (options.includeInactive || card.is_active)
    && (!options.geography || card.geography.toUpperCase() === options.geography),
  )
}

export function getCatalogTransferPartners(options: { includeInactive?: boolean } = {}): TransferPartner[] {
  return options.includeInactive ? transferPartners : transferPartners.filter((partner) => partner.is_active)
}

export function getCatalogTransferPartnerById(id: string): TransferPartner | null {
  return transferPartners.find((partner) => partner.id === id) ?? null
}
