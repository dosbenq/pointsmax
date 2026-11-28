import { getCatalogPrograms } from '@/lib/catalog'
import type { LabProgram } from './types'

/** Card-points programs and airline programs a person in this region can hold (server only). */
export function getLabPrograms(region: 'us' | 'in'): LabProgram[] {
  return getCatalogPrograms({ geography: region === 'in' ? 'IN' : 'US' })
    .filter((p) => p.type === 'transferable_points' || p.type === 'airline_miles')
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      short_name: p.short_name ?? p.name,
      color_hex: p.color_hex ?? null,
      kind: p.type === 'transferable_points' ? ('bank' as const) : ('airline' as const),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
