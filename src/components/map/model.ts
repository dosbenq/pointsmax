// What the map and the list show, from the places, the visitor's marks and
// (later) reach. Pure and tested; the renderer and the list both read it.

import { bearingDeg, compass, distanceKm, roundKm, type Compass } from '@/lib/geo/geo'
import { homeOf, REGIONS, type Home, type Place, type RegionId } from '@/lib/geo/places'
import type { MapState } from '@/lib/guide/store/map-state'

/**
 * Reach, per place, will come from the trip engine (calc/place-reach.ts):
 *   in      your points cover a return       solid jade disc, solid jade arc
 *   almost  short by a little                jade ring, lower half filled, dotted jade arc
 *   out     not yet                          small grey disc, no arc
 *   none    no award prices to here yet      small hollow ring, no arc
 * Until the engine exists no reach is supplied: every place is `null` and is
 * drawn plain, and the page makes no reach claim.
 */
export type Reach = 'in' | 'almost' | 'out' | 'none'
export type ReachByPlace = Readonly<Record<string, Reach | undefined>>
export const REACH_ORDER: Reach[] = ['in', 'almost', 'out', 'none']
/** The words for each state. The engine will supply the sentence that explains it (points short, a transfer bonus...). */
export const REACH_TEXT: Record<Reach, { label: string }> = {
  in: { label: 'Within reach' },
  almost: { label: 'Almost' },
  out: { label: 'Out of reach' },
  none: { label: 'No data yet' },
}

export type MapFilter = 'all' | 'been' | 'want'
export const FILTERS: { id: MapFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'been', label: 'Been' },
  { id: 'want', label: 'Want to go' },
]

export interface PlaceRow extends Place {
  /** km from home, rounded to 10. */
  km: number
  /** The compass point a flight from home leaves on (great circle). */
  heading: Compass
  been: boolean
  want: boolean
  reach: Reach | null
}

export function placeRows(places: readonly Place[], state: MapState, reach?: ReachByPlace): PlaceRow[] {
  const home = homeOf(state.home)
  const been = new Set(state.been)
  const want = new Set(state.want)
  return places.map((p) => ({
    ...p,
    km: roundKm(distanceKm(home, p)),
    heading: compass(bearingDeg(home, p)),
    been: been.has(p.id),
    want: want.has(p.id),
    reach: reach?.[p.id] ?? null,
  }))
}

export function matches(row: PlaceRow, filter: MapFilter): boolean {
  return filter === 'all' || (filter === 'been' ? row.been : row.want)
}

export interface MapSummary {
  been: number
  want: number
  /** Countries with at least one place marked been, by ISO numeric code (for the tint). */
  beenCountries: string[]
  counts: Record<MapFilter, number>
}

export function summarise(rows: readonly PlaceRow[]): MapSummary {
  const been = rows.filter((r) => r.been)
  const want = rows.filter((r) => r.want).length
  return {
    been: been.length,
    want,
    beenCountries: [...new Set(been.map((r) => r.isoN))],
    counts: { all: rows.length, been: been.length, want },
  }
}

export interface RowGroup {
  id: RegionId
  name: string
  rows: PlaceRow[]
}

/** The list's groups: by region (in a fixed order, near to far from India), and in each the nearest to home first. */
export function groupRows(rows: readonly PlaceRow[], filter: MapFilter): RowGroup[] {
  return REGIONS.map((r) => ({ id: r.id, name: r.name, rows: rows.filter((x) => x.region === r.id && matches(x, filter)).sort((a, b) => a.km - b.km || a.name.localeCompare(b.name)) })).filter((g) => g.rows.length > 0)
}

export function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many
}

/** The sentence a row or a card says about a place, for screen readers. */
export function rowLabel(row: PlaceRow, home: Home, km: string): string {
  const marks = [row.reach ? `${REACH_TEXT[row.reach].label}.` : '', row.been ? 'Been.' : '', row.want ? 'Want to go.' : ''].filter(Boolean).join(' ')
  return `${row.name}, ${row.country}. ${km} km from ${home.name}.${marks ? ` ${marks}` : ''}`
}
