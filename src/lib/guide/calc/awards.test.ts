import { describe, expect, it } from 'vitest'
import raw from '@/data/guide/programme-profiles.json'
import { data } from '../client-data'
import { profilesFile } from '../programme-profiles-data'
import {
  ProfilesError, cabinsIn, cheapestTo, coveredCabins, covers, entryPrice, parseProfiles, placesWithPrices, pricesTo, profileFor, walletIn,
  type AwardRow, type ProfilesFile,
} from './awards'
import { fixture as ix } from './fixture'

const row = (id: string, places: string[], prices: AwardRow['prices']): AwardRow => ({ id, from: 'India', to: id, zone: null, on: null, places, prices })

const mini: ProfilesFile = {
  schema: 1,
  checkedOn: '2026-12-11',
  places: [{ id: 'sin', name: 'Singapore', region: 'Asia' }, { id: 'lon', name: 'London', region: 'Europe' }, { id: 'nyc', name: 'New York', region: 'America' }],
  programmes: [
    {
      slug: 'a', kind: 'airline', asOf: null, line: '', intro: '', about: '', base: { country: null, hubs: [] }, status: null, india: null, partners: null,
      nights: null, rules: { expiry: null, pooling: null, stopovers: null, changes: null }, goodFor: [], watchOut: [],
      awards: {
        chart: 'prices', text: null, surcharges: null,
        tables: [
          { id: 'saver', title: '', note: '', trip: 'one-way', fromIndia: true, primary: true, rows: [row('s1', ['sin'], { economy: 19000, business: 45000 }), row('s2', ['lon'], { business: 70000 })] },
          { id: 'std', title: '', note: '', trip: 'one-way', fromIndia: true, primary: false, rows: [row('x1', ['sin'], { economy: 1000 })] },
        ],
      },
    },
    {
      slug: 'b', kind: 'airline', asOf: null, line: '', intro: '', about: '', base: { country: null, hubs: [] }, status: null, india: null, partners: null,
      nights: null, rules: { expiry: null, pooling: null, stopovers: null, changes: null }, goodFor: [], watchOut: [],
      awards: {
        chart: 'prices', text: null, surcharges: null,
        tables: [
          { id: 'z', title: '', note: '', trip: 'one-way', fromIndia: true, primary: true, rows: [row('z1', ['sin'], { economy: 22500, business: 35000 }), row('z2', ['sin'], { economy: 28500 })] },
        ],
      },
    },
    {
      slug: 'c', kind: 'airline', asOf: null, line: '', intro: '', about: '', base: { country: null, hubs: [] }, status: null, india: null, partners: null,
      nights: null, rules: { expiry: null, pooling: null, stopovers: null, changes: null }, goodFor: [], watchOut: [],
      awards: { chart: 'prices', text: null, surcharges: null, tables: [{ id: 'rt', title: '', note: '', trip: 'round-trip', fromIndia: true, primary: true, rows: [row('r1', ['sin'], { economy: 2000 })] }] },
    },
  ],
}

describe('pricesTo()', () => {
  it('gives each programme its cheapest primary row, one-way first, cheapest first', () => {
    const got = pricesTo(mini, 'sin')
    expect(got.map((g) => [g.programme, g.row.id, g.trip])).toEqual([['a', 's1', 'one-way'], ['b', 'z1', 'one-way'], ['c', 'r1', 'round-trip']])
  })
  it('lists nothing for a place no chart names', () => {
    expect(pricesTo(mini, 'nyc')).toEqual([])
  })
})

describe('cheapestTo()', () => {
  it('compares one cabin across programmes, one-way primary rows only', () => {
    expect(cheapestTo(mini, 'sin', 'economy')).toMatchObject({ programme: 'a', miles: 19000 })
    expect(cheapestTo(mini, 'sin', 'business')).toMatchObject({ programme: 'b', miles: 35000 })
    expect(cheapestTo(mini, 'sin', 'first')).toBeNull()
  })
})

describe('placesWithPrices()', () => {
  it('keeps places with a price, counting programmes', () => {
    expect(placesWithPrices(mini).map((p) => [p.place.id, p.programmes])).toEqual([['sin', 3], ['lon', 1]])
  })
})

describe('covers() and coveredCabins()', () => {
  it('needs both numbers, and enough miles', () => {
    expect(covers(19000, 19000)).toBe(true)
    expect(covers(18999, 19000)).toBe(false)
    expect(covers(null, 19000)).toBe(false)
    expect(covers(50000, undefined)).toBe(false)
    expect(coveredCabins(45000, { prices: { economy: 19000, business: 45000, first: 61500 } })).toEqual(['economy', 'business'])
  })
  it('entryPrice and cabinsIn read cabins in order', () => {
    expect(entryPrice({ prices: { business: 70000, first: 90000 } })).toEqual({ cabin: 'business', miles: 70000 })
    expect(cabinsIn({ rows: [row('q', [], { first: 1 }), row('r', [], { economy: 2 })] })).toEqual(['economy', 'first'])
  })
})

describe('parseProfiles()', () => {
  it('rejects unknown programmes, broken prices and places on rows that do not start in India', () => {
    expect(() => parseProfiles(mini, ['a', 'b'])).toThrow(ProfilesError)
    const bad = structuredClone(mini)
    bad.programmes[0].awards.tables[0].rows[0].prices.economy = 1.5
    expect(() => parseProfiles(bad, ['a', 'b', 'c'])).toThrow(/whole number/)
    const onward = structuredClone(mini)
    onward.programmes[0].awards.tables[0].fromIndia = false
    expect(() => parseProfiles(onward, ['a', 'b', 'c'])).toThrow(/does not start in India/)
  })
})

describe('the real profiles', () => {
  it('parse against the bundle', () => {
    expect(() => parseProfiles(raw, data.programmes.map((p) => p.slug))).not.toThrow()
    expect(profilesFile.programmes).toHaveLength(data.programmes.length)
  })

  it('KrisFlyer: India to Singapore Saver is 19,000 economy and 45,000 business, from the official chart', () => {
    const k = profileFor(profilesFile, 'singapore-krisflyer')!
    const sin = k.awards.tables.find((t) => t.id === 'saver')!.rows.find((r) => r.places.includes('singapore'))!
    expect(sin.prices).toMatchObject({ economy: 19000, business: 45000 })
    expect(cheapestTo(profilesFile, 'singapore', 'economy')).toMatchObject({ programme: 'singapore-krisflyer', miles: 19000 })
  })

  it('Air India shows no chart: its prices are not official', () => {
    const ai = profileFor(profilesFile, 'air-india-maharaja-club')!
    expect(ai.awards.tables).toEqual([])
    expect(ai.awards.chart).toBe('unread')
    expect(pricesTo(profilesFile, 'europe').some((p) => p.programme === 'air-india-maharaja-club')).toBe(false)
  })

  it('Miles & More is listed as round trip, after one-way prices', () => {
    const eu = pricesTo(profilesFile, 'europe')
    const mm = eu.findIndex((p) => p.programme === 'miles-and-more')
    expect(eu[mm].trip).toBe('round-trip')
    expect(eu.slice(0, mm).every((p) => p.trip === 'one-way')).toBe(true)
  })

  it('every place with a price is reached by at least one official table', () => {
    for (const { place } of placesWithPrices(profilesFile)) {
      for (const p of pricesTo(profilesFile, place.id)) expect(p.row.places).toContain(place.id)
    }
  })

  it('walletIn() is walletReach() for one programme', () => {
    expect(walletIn(ix, [{ card: 'atlas', balance: 100_000 }], 'aeroplan')?.miles).toBe(60_000)
    expect(walletIn(ix, [{ card: 'atlas' }], 'nowhere')).toBeNull()
  })
})

describe('asOfText()', () => {
  it('names the month and year', async () => {
    const { asOfText } = await import('./awards')
    expect(asOfText('2026-12-11')).toBe('December 2026')
    expect(asOfText('2027-01-01')).toBe('January 2027')
  })
})
