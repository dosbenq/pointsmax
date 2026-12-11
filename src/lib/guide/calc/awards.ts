// Award prices: what a ticket or a night costs in a programme, where a place
// can be reached from India, and whether a wallet's points cover a price.
// The prices come from src/data/guide/programme-profiles.json (official charts
// only; research/programme_profiles.py). A place has a price only when the data
// build mapped a chart row to it explicitly; nothing here guesses a zone.

import type { DataIndex } from './data'
import type { When } from './types'
import { walletReach, type Holding, type ProgrammeReach } from './wallet'

export type Cabin = 'economy' | 'premium' | 'business' | 'first'
export const CABINS: readonly Cabin[] = ['economy', 'premium', 'business', 'first']
export const CABIN_LABEL: Record<Cabin, string> = { economy: 'Economy', premium: 'Premium economy', business: 'Business', first: 'First' }
export type Trip = 'one-way' | 'round-trip'
export type ChartState = 'prices' | 'unread' | 'none'

export interface AwardRow {
  id: string
  /** "India", "Delhi", or a hub for onward tables. */
  from: string
  /** The destination in plain words. */
  to: string
  /** The chart's zone or the distance, in plain words. */
  zone: string | null
  /** The airline that flies it, where the chart is per airline. */
  on: string | null
  /** Places this price is listed under (only rows that start in India). */
  places: string[]
  prices: Partial<Record<Cabin, number>>
}

export interface AwardTable {
  id: string
  title: string
  note: string
  trip: Trip
  fromIndia: boolean
  /** Used by pricesTo() and cheapestTo(). */
  primary: boolean
  rows: AwardRow[]
}

export interface Place {
  id: string
  name: string
  region: string
}

export interface HotelNights {
  kind: 'from' | 'tiers' | 'value' | 'dynamic' | 'categories' | 'unknown'
  text: string
  value: string | null
  from: number | null
  tiers: { label: string; points: number }[]
}

export interface ProgrammeProfile {
  slug: string
  kind: 'airline' | 'hotel'
  asOf: string | null
  line: string
  intro: string
  about: string
  base: { country: string | null; hubs: string[] }
  status: string | null
  india: { text: string; cities: string[] } | null
  partners: string | null
  awards: { chart: ChartState; text: string | null; surcharges: string | null; tables: AwardTable[] }
  nights: HotelNights | null
  rules: { expiry: string | null; pooling: string | null; stopovers: string | null; changes: string | null }
  goodFor: string[]
  watchOut: string[]
}

export interface ProfilesFile {
  schema: 1
  checkedOn: string | null
  places: Place[]
  programmes: ProgrammeProfile[]
}

export class ProfilesError extends Error {}

const isPrice = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0

/** Checks the display file once: known programmes and places, whole positive prices, known cabins. */
export function parseProfiles(raw: unknown, programmeSlugs: readonly string[]): ProfilesFile {
  const f = raw as ProfilesFile
  if (!f || f.schema !== 1 || !Array.isArray(f.programmes) || !Array.isArray(f.places)) throw new ProfilesError('programme profiles: bad file')
  const known = new Set(programmeSlugs)
  const places = new Set(f.places.map((p) => p.id))
  for (const p of f.programmes) {
    if (!known.has(p.slug)) throw new ProfilesError(`programme profiles: unknown programme ${p.slug}`)
    for (const t of p.awards.tables) {
      for (const r of t.rows) {
        for (const [cabin, miles] of Object.entries(r.prices)) {
          if (!CABINS.includes(cabin as Cabin)) throw new ProfilesError(`${p.slug} ${r.id}: unknown cabin ${cabin}`)
          if (!isPrice(miles)) throw new ProfilesError(`${p.slug} ${r.id}: ${cabin} price is not a whole number`)
        }
        for (const id of r.places) if (!places.has(id)) throw new ProfilesError(`${p.slug} ${r.id}: unknown place ${id}`)
        if (r.places.length && !t.fromIndia) throw new ProfilesError(`${p.slug} ${r.id}: a place on a row that does not start in India`)
      }
    }
    if (p.nights?.from != null && !isPrice(p.nights.from)) throw new ProfilesError(`${p.slug}: nights.from`)
    for (const t of p.nights?.tiers ?? []) if (!isPrice(t.points)) throw new ProfilesError(`${p.slug}: tier ${t.label}`)
  }
  return f
}

export function profileFor(file: ProfilesFile, slug: string): ProgrammeProfile | null {
  return file.programmes.find((p) => p.slug === slug) ?? null
}

export function placeById(file: ProfilesFile, id: string): Place | null {
  return file.places.find((p) => p.id === id) ?? null
}

/** The cabins a table prices, in cabin order. */
export function cabinsIn(table: Pick<AwardTable, 'rows'>): Cabin[] {
  return CABINS.filter((c) => table.rows.some((r) => r.prices[c] != null))
}

/** A row's lowest price, in the first cabin it prices (economy first). */
export function entryPrice(row: Pick<AwardRow, 'prices'>): { cabin: Cabin; miles: number } | null {
  for (const cabin of CABINS) {
    const miles = row.prices[cabin]
    if (miles != null) return { cabin, miles }
  }
  return null
}

function cheaper(a: AwardRow, b: AwardRow): number {
  // Like with like: economy against economy when both have it, else each row's entry price.
  for (const cabin of CABINS) {
    const x = a.prices[cabin]
    const y = b.prices[cabin]
    if (x != null && y != null) return x - y
  }
  return (entryPrice(a)?.miles ?? Infinity) - (entryPrice(b)?.miles ?? Infinity)
}

export interface PlacePrice {
  programme: string
  table: AwardTable
  row: AwardRow
  trip: Trip
}

/**
 * Every programme with a published price from India to a place: per programme,
 * its cheapest row on a primary table. One-way prices first, cheapest first;
 * round-trip charts after them, since the two cannot be compared.
 */
export function pricesTo(file: ProfilesFile, place: string): PlacePrice[] {
  const out: PlacePrice[] = []
  for (const p of file.programmes) {
    let best: PlacePrice | null = null
    for (const table of p.awards.tables) {
      if (!table.primary || !table.fromIndia) continue
      for (const row of table.rows) {
        if (!row.places.includes(place)) continue
        if (!best || cheaper(row, best.row) < 0) best = { programme: p.slug, table, row, trip: table.trip }
      }
    }
    if (best) out.push(best)
  }
  return out.sort((a, b) => (a.trip === b.trip ? 0 : a.trip === 'one-way' ? -1 : 1) || cheaper(a.row, b.row) || a.programme.localeCompare(b.programme))
}

/** The cheapest published one-way price from India to a place in one cabin, across programmes. */
export function cheapestTo(file: ProfilesFile, place: string, cabin: Cabin): { programme: string; row: AwardRow; table: AwardTable; miles: number } | null {
  let best: { programme: string; row: AwardRow; table: AwardTable; miles: number } | null = null
  for (const p of file.programmes) {
    for (const table of p.awards.tables) {
      if (!table.primary || !table.fromIndia || table.trip !== 'one-way') continue
      for (const row of table.rows) {
        const miles = row.prices[cabin]
        if (miles == null || !row.places.includes(place)) continue
        if (!best || miles < best.miles || (miles === best.miles && p.slug < best.programme)) best = { programme: p.slug, row, table, miles }
      }
    }
  }
  return best
}

/** Places with at least one published price from India, in the file's order, with how many programmes price them. */
export function placesWithPrices(file: ProfilesFile): { place: Place; programmes: number }[] {
  return file.places
    .map((place) => ({ place, programmes: pricesTo(file, place.id).length }))
    .filter((p) => p.programmes > 0)
}

/** Whether a number of miles (or points) pays a price. Unknown miles or price: no. */
export function covers(miles: number | null | undefined, price: number | null | undefined): boolean {
  return miles != null && price != null && miles >= price
}

/** The cabins of a row that a number of miles pays for. */
export function coveredCabins(miles: number | null | undefined, row: Pick<AwardRow, 'prices'>): Cabin[] {
  return CABINS.filter((c) => covers(miles, row.prices[c]))
}

/**
 * What a wallet gets in one programme: walletReach() for that programme (the
 * routes, best first, the combined miles within every limit and each card's
 * contribution), or null when no card in the wallet reaches it.
 */
export function walletIn(index: DataIndex, holdings: Holding[], programme: string, when: When = 'today'): ProgrammeReach | null {
  return walletReach(index, holdings, when).find((r) => r.programme.slug === programme) ?? null
}

/** The miles a wallet gets in every programme it reaches (null where balances are missing). */
export function walletMiles(index: DataIndex, holdings: Holding[], when: When = 'today'): Map<string, number | null> {
  return new Map(walletReach(index, holdings, when).map((r) => [r.programme.slug, r.miles]))
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2026-12-11" -> "December 2026": how dated facts (routes, an airline's state) are labelled. */
export function asOfText(iso: string): string {
  const [y, m] = iso.split('-').map(Number)
  return `${MONTH_NAMES[m - 1]} ${y}`
}
