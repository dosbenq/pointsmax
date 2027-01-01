// Trips, found in what was paid: card payments name the city they were made in,
// and flights and stays are booked before. What the visitor says always wins:
// a trip typed in, one that was not a trip, a payment that was not part of it.
// Pure; amounts are paise, negative out.

import { PLACES } from '../geo/places'
import { COUNTRIES, countryById, INDIA, INDIAN_CITIES, MORE_CITIES, type Spot } from '../geo/world'
import { addDays, monthOf } from './dates'
import type { Row } from './model'
import { REGIONS, type RegionId } from './region'
import { placeAtEnd, US_CITIES } from './us/cities'

/** A trip the visitor typed in. */
export interface OwnTrip {
  id: string
  /** "Goa", or "Paris and Zurich". */
  name: string
  from: string
  to: string
}

/** What the visitor said about their travels. */
export interface Travel {
  /** Countries coloured in by hand (ISO numeric). */
  been: string[]
  /** Countries found here that they have not been to. */
  not: string[]
  trips: OwnTrip[]
  /** A payment of every trip found that was not one. */
  hidden: string[]
  /** Payments that were not part of a trip. */
  out: string[]
}
export const NO_TRAVEL: Travel = { been: [], not: [], trips: [], hidden: [], out: [] }

export interface Trip {
  id: string
  name: string
  /** Where on the map; empty when a typed name is not one we know. */
  stops: Spot[]
  from: string
  to: string
  days: number
  /** Typed in, or found in card payments. */
  by: 'you' | 'card'
  /** A statement covers at least a day of it. */
  read: boolean
  /** Flights, trains and stays paid before it began. */
  booked: Row[]
  /** Paid on its days. */
  there: Row[]
  bookedSpent: number
  thereSpent: number
  spent: number
}

export interface Travels {
  /** Latest first. */
  trips: Trip[]
  /** Countries with too long a stay to be a trip: lived in, or worked in. */
  lived: string[]
}

const DAY_MS = 86_400_000
const between = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS)
const plain = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

// ---------------------------------------------------------------------------
// The place in a payment
// ---------------------------------------------------------------------------

/** Other names cards print. */
const ALIASES: Record<string, string[]> = {
  MLE: ['Maldives'], DPS: ['Denpasar'], NYC: ['Brooklyn', 'Manhattan'], HKG: ['HK'], SGN: ['Saigon'], IST: ['Turkiye'], KWI: ['Kuwait'], MRU: ['Port Louis'],
  Mumbai: ['Bombay', 'Navi Mumbai', 'Thane'], Delhi: ['New Delhi', 'Gurgaon', 'Gurugram', 'Noida', 'Ghaziabad', 'Faridabad'], Bengaluru: ['Bangalore'], Chennai: ['Madras'], Kolkata: ['Calcutta'], Kochi: ['Cochin', 'Ernakulam'],
  Goa: ['Panaji', 'Panjim', 'Calangute', 'Candolim', 'Anjuna', 'Margao', 'Mapusa', 'North Goa', 'South Goa'], Mysuru: ['Mysore'], Puducherry: ['Pondicherry'], Dharamshala: ['McLeod Ganj', 'Mcleodganj'], Coorg: ['Madikeri'], Alappuzha: ['Alleppey'], Thiruvananthapuram: ['Trivandrum'], Visakhapatnam: ['Vizag'],
  '792:Goreme': ['Cappadocia'], '446:Macau': ['Macao'],
}
/** Countries whose name is also a common word, a person or a shop: a payment has to name a city there instead. */
const UNCLEAR = new Set(['Chad', 'Jordan', 'Mali', 'Niger', 'Cuba', 'Georgia', 'Dominica', 'Grenada', 'Guinea', 'Oman', 'Togo', 'Peru', 'India', 'Monaco', 'Malta'])

const names = (s: Spot): string[] => [...(s.id === 'MLE' ? [] : [s.name]), ...(ALIASES[s.id] ?? []), ...(s.isoN === INDIA ? ALIASES[s.name] ?? [] : [])].map(plain)
const countrySpot = (isoN: string): Spot => {
  const c = countryById.get(isoN)!
  return { id: `c:${isoN}`, name: c.name, isoN, lat: c.lat, lon: c.lon }
}
const CITIES: Spot[] = [...PLACES.map(({ id, name, isoN, lat, lon }) => ({ id, name, isoN, lat, lon })), ...MORE_CITIES, ...INDIAN_CITIES]
const COUNTRY_SPOTS: Spot[] = COUNTRIES.filter((c) => c.isoN !== INDIA).map((c) => countrySpot(c.isoN))

const byName = new Map<string, Spot>()
// American towns first, so any other place of the same name wins: "Paris" is not in Texas.
for (const c of US_CITIES) byName.set(plain(c.name), c).set(plain(`${c.name}, ${c.state}`), c)
// Cities last, so "Singapore" is the city and not the whole country.
for (const s of [...COUNTRY_SPOTS, ...[...CITIES].reverse()]) for (const n of names(s)) byName.set(n, s)
byName.set('usa', countrySpot('840')).set('uk', countrySpot('826')).set('uae', countrySpot('784')).set('turkey', countrySpot('792')).set('male', CITIES.find((c) => c.id === 'MLE')!)

const alternatives = (list: string[]) => [...new Set(list)].sort((a, b) => b.length - a.length).join('|')
const anywhere = new RegExp(`\\b(${alternatives(PLACES.flatMap((p) => names(p)))})\\b`)
/** Less certain names count only where a card machine prints its city: at the end, before a country code or a number. */
const atTheEnd = new RegExp(`\\b(${alternatives([...MORE_CITIES, ...INDIAN_CITIES, ...COUNTRY_SPOTS.filter((c) => !UNCLEAR.has(c.name))].flatMap(names))})(?:[\\s,/-]+[a-z]{2,3})?[\\s\\d:/.,-]*$`)

/** UPI, bank transfers and anything bought online name places the payer never went to. */
const REMOTE = /\b(UPI|NEFT|IMPS|RTGS|N?ACH|ECOM|SI|PG|ONLINE|WWW)\b|\.(COM|IN|IO|AI|NET|ORG)\b/i

/** The same in American statements. */
const US_REMOTE = /\b(ZELLE|VENMO|PAYPAL|ACH|PPD|WEB ID|ONLINE|WWW|TRANSFER|BILL|AUTOPAY)\b|\.(COM|NET|ORG|IO|AI)\b/i

/** The city, or failing that the country, a card payment was made in. */
export function spotIn(text: string, region: RegionId = 'in'): Spot | null {
  if (region === 'us') {
    if (US_REMOTE.test(text)) return null
    const { city, state } = placeAtEnd(text)
    // A state at the end says it is at home, whether or not we know the town.
    if (city || state) return city
  }
  if (REMOTE.test(text)) return null
  const t = plain(text)
  const name = t.match(anywhere)?.[1] ?? t.match(atTheEnd)?.[1]
  return (name && byName.get(name)) || null
}

/** The places in a name the visitor typed: "Goa", "Osaka, Japan", "Paris and Zurich". */
export function stopsIn(name: string): Spot[] {
  const whole = byName.get(plain(name))
  const found = whole ? [whole] : name.split(/,|&|\/|\band\b|\bto\b/i).flatMap((part) => byName.get(plain(part)) ?? [])
  const once = [...new Map(found.map((s) => [s.id, s])).values()]
  // "Osaka, Japan" is Osaka.
  return once.filter((s) => !s.id.startsWith('c:') || !once.some((o) => o !== s && o.isoN === s.isoN))
}

/** What the "where" field offers: "Bangkok, Thailand", then whole countries. */
const placeNames = (cities: Spot[]): string[] => [
  ...cities.map((s) => (s.name === countryById.get(s.isoN)?.name ? s.name : `${s.name}, ${countryById.get(s.isoN)?.name}`)),
  ...COUNTRY_SPOTS.map((s) => s.name),
].filter((n, i, all) => all.indexOf(n) === i).sort((a, b) => a.localeCompare(b))
const OFFERED: Record<RegionId, string[]> = {
  in: placeNames(CITIES),
  us: [...US_CITIES.map((c) => `${c.name}, ${c.state}`), ...placeNames(CITIES.filter((c) => c.isoN !== REGIONS.us.home))].sort((a, b) => a.localeCompare(b)),
}
export const placesFor = (region: RegionId): string[] => OFFERED[region]

// ---------------------------------------------------------------------------
// Trips
// ---------------------------------------------------------------------------

/** Days without a payment before a stay counts as two. */
const PAUSE = 10
/** Days between two places on one trip. */
const ONWARD = 3
/** Longer than this is living there. */
const LONGEST = { abroad: 45, home: 21 }
/** How long before a trip its flight may have been booked. */
const AHEAD = 90

interface Run {
  spots: Spot[]
  rows: Row[]
  from: string
  to: string
}

const isAtHome = (r: Run, home: string) => r.spots[0].isoN === home
export const joined = (list: string[]): string => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`)

/** Stays: payments in one place, days apart at most PAUSE, two or more of them. */
function findRuns(rows: Row[], months: number, region: RegionId): { runs: Run[]; lived: string[] } {
  const there = new Map<string, { spot: Spot; rows: Row[] }>()
  for (const r of rows) {
    if (r.amount >= 0 || r.category === 'subscriptions' || r.category === 'travel') continue
    const spot = spotIn(r.text, region)
    if (spot) there.set(spot.id, { spot, rows: [...(there.get(spot.id)?.rows ?? []), r] })
  }
  const lived = new Set<string>()
  const runs: Run[] = []
  for (const { spot, rows: list } of there.values()) {
    const home = spot.isoN === REGIONS[region].home
    // With a month or two read, the city someone lives in looks like a visit to it.
    if (home && months < 3) continue
    const seen = new Set(list.map((r) => monthOf(r.date))).size
    const own: Run[] = []
    for (const r of list) {
      const run = own.at(-1)
      if (run && between(run.to, r.date) <= PAUSE) {
        run.rows.push(r)
        run.to = r.date
      } else own.push({ spots: [spot], rows: [r], from: r.date, to: r.date })
    }
    const stays = own.some((r) => between(r.from, r.to) > (home ? LONGEST.home : LONGEST.abroad))
    if (stays || seen >= 5 || (seen >= 3 && seen >= months * 0.4)) {
      if (!home) lived.add(spot.isoN)
      continue
    }
    runs.push(...own.filter((r) => r.rows.length >= 2))
  }
  return { runs: runs.sort((a, b) => a.from.localeCompare(b.from)), lived: [...lived] }
}

/** One place after another is one trip. */
function joinRuns(runs: Run[], home: string): Run[] {
  const all: Run[] = []
  for (const run of runs) {
    const before = all.findLast((r) => isAtHome(r, home) === isAtHome(run, home))
    if (before && between(before.to, run.from) <= ONWARD) {
      if (!before.spots.some((s) => s.id === run.spots[0].id)) before.spots.push(run.spots[0])
      before.rows.push(...run.rows)
      if (run.to > before.to) before.to = run.to
    } else all.push({ ...run, spots: [...run.spots], rows: [...run.rows] })
  }
  return all
}

export function buildTrips(rows: Row[], travel: Travel, opts: { months: number; covered(day: string): boolean; /** Payees paid every month: rent and the like go on wherever you are. */ regular: ReadonlySet<string>; region?: RegionId }): Travels {
  const region = opts.region ?? 'in'
  const { runs, lived } = findRuns(rows, opts.months, region)
  const hidden = new Set(travel.hidden)
  const typed = travel.trips.map((t) => ({ id: t.id, name: t.name, stops: stopsIn(t.name), from: t.from, to: t.to, by: 'you' as const, named: new Set<Row>() }))
  const found = joinRuns(runs, REGIONS[region].home)
    .filter((r) => !r.rows.some((x) => hidden.has(x.id)) && !typed.some((t) => t.from <= r.to && t.to >= r.from))
    .map((r) => ({ id: `card:${r.rows[0].id}`, name: joined(r.spots.map((s) => s.name)), stops: r.spots, from: r.from, to: r.to, by: 'card' as const, named: new Set(r.rows) }))
  const all = [...typed, ...found].sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to))

  const left = new Set(rows.filter((r) => !travel.out.includes(r.id)))
  const take = (wanted: (r: Row) => boolean): Row[] => {
    const mine = [...left].filter(wanted)
    mine.forEach((r) => left.delete(r))
    return mine
  }
  const there = all.map((t) => take((r) => r.date >= t.from && r.date <= t.to && (t.named.has(r) || r.category === 'travel' || (r.group === 'everyday' && !opts.regular.has(r.payee.key)))))
  // After every trip has its own days, so a taxi on one is not a booking for the next.
  const trips = all.map((t, i): Trip => {
    const booked = take((r) => r.category === 'travel' && r.date < t.from && between(r.date, t.from) <= AHEAD)
    const [bookedSpent, thereSpent] = [booked, there[i]].map((list) => Math.max(0, -list.reduce((n, r) => n + r.amount, 0)))
    let read = false
    for (let d = t.from; d <= t.to && !read; d = addDays(d, 1)) read = opts.covered(d)
    return { id: t.id, name: t.name, stops: t.stops, from: t.from, to: t.to, by: t.by, days: between(t.from, t.to) + 1, read, booked, there: there[i], bookedSpent, thereSpent, spent: bookedSpent + thereSpent }
  })
  return { trips: trips.sort((a, b) => b.from.localeCompare(a.from)), lived }
}

/** A payment of the trip that marks it as not one; for a trip typed in, nothing. */
export const hideTrip = (travel: Travel, trip: Trip): Travel =>
  trip.by === 'you' ? { ...travel, trips: travel.trips.filter((t) => t.id !== trip.id) } : { ...travel, hidden: [...travel.hidden, trip.id.slice('card:'.length)] }

// ---------------------------------------------------------------------------
// Countries
// ---------------------------------------------------------------------------

export interface Visited {
  isoN: string
  name: string
  /** Trips there, latest first. */
  trips: Trip[]
}

/** Every country been to beyond home, by name. `marks`: countries marked on the points map. */
export function visited({ trips, lived }: Travels, travel: Travel, marks: string[] = [], region: RegionId = 'in'): Visited[] {
  const all = new Set([...travel.been, ...marks, ...lived, ...trips.flatMap((t) => t.stops.map((s) => s.isoN))])
  return [...all]
    .filter((id) => id !== REGIONS[region].home && countryById.has(id) && !travel.not.includes(id))
    .map((isoN) => ({ isoN, name: countryById.get(isoN)!.name, trips: trips.filter((t) => t.stops.some((s) => s.isoN === isoN)) }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function markCountry(travel: Travel, isoN: string, been: boolean): Travel {
  const without = (list: string[]) => list.filter((x) => x !== isoN)
  return been ? { ...travel, been: [...without(travel.been), isoN], not: without(travel.not) } : { ...travel, been: without(travel.been), not: [...without(travel.not), isoN] }
}

// ---------------------------------------------------------------------------
// What travel costs
// ---------------------------------------------------------------------------

export interface TravelCost {
  /** Trips that began in the year up to the last day read. */
  year: { spent: number; days: number; trips: number }
  /** A day on a trip, without what was booked ahead. */
  away: number | null
  /** An everyday day at home. */
  home: number | null
  /** The middle trip, for saving towards the next. */
  usual: number | null
}

export function travelCost(trips: Trip[], rows: Row[], last: string, readDays: string[]): TravelCost {
  const paid = trips.filter((t) => t.read && t.spent > 0)
  const recent = paid.filter((t) => last && between(t.from, last) < 365)
  const sum = (list: Trip[], of: (t: Trip) => number) => list.reduce((n, t) => n + of(t), 0)
  const days = sum(paid, (t) => t.days)
  const onTrip = (day: string) => trips.some((t) => t.from <= day && t.to >= day)
  const homeDays = readDays.filter((d) => !onTrip(d)).length
  const homeSpent = -rows.filter((r) => r.group === 'everyday' && !onTrip(r.date)).reduce((n, r) => n + r.amount, 0)
  const sorted = paid.map((t) => t.spent).sort((a, b) => a - b)
  return {
    year: { spent: sum(recent, (t) => t.spent), days: sum(recent, (t) => t.days), trips: recent.length },
    away: days ? Math.round(sum(paid, (t) => t.thereSpent) / days) : null,
    home: homeDays >= 14 && homeSpent > 0 ? Math.round(homeSpent / homeDays) : null,
    usual: sorted.length ? sorted[sorted.length >> 1] : null,
  }
}
