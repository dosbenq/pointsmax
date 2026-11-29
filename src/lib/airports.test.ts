import { describe, expect, it } from 'vitest'
import data from '@/data/airports.json'
import { CITY_GROUPS, airportsFor, findPlace, searchPlaces, type AirportRow } from './airports'

const airports = (data as unknown as { airports: AirportRow[] }).airports
const codes = (q: string) => searchPlaces(q, airports).map((o) => o.code)

describe('airport data', () => {
  it('has thousands of airports with unique IATA codes', () => {
    expect(airports.length).toBeGreaterThan(3000)
    expect(new Set(airports.map((a) => a[0])).size).toBe(airports.length)
  })

  it('has every member of every city group, and no group code that is also an airport', () => {
    const known = new Set(airports.map((a) => a[0]))
    for (const group of CITY_GROUPS) {
      for (const member of group.members) expect(known.has(member), `${group.code} ${member}`).toBe(true)
      expect(known.has(group.code), group.code).toBe(false)
    }
  })

  it('includes the airports India-first trips need', () => {
    for (const code of ['DEL', 'BOM', 'NMI', 'BLR', 'MAA', 'CCU', 'HYD', 'GOX', 'COK', 'LHR', 'JFK', 'SFO', 'DXB', 'SIN']) {
      expect(airports.some((a) => a[0] === code), code).toBe(true)
    }
  })
})

describe('searchPlaces', () => {
  it('finds New York as a city and its airports', () => {
    expect(codes('nyc')[0]).toBe('NYC')
    expect(codes('new york')[0]).toBe('NYC')
    expect(codes('new york')).toEqual(expect.arrayContaining(['JFK', 'LGA']))
    expect(codes('new')).toContain('NYC')
  })

  it('finds an airport by its code first', () => {
    expect(codes('jfk')[0]).toBe('JFK')
    expect(codes('DEL')[0]).toBe('DEL')
  })

  it('matches partial city names and old names', () => {
    expect(codes('lond')[0]).toBe('LON')
    expect(codes('mumbai')).toEqual(expect.arrayContaining(['BOM', 'NMI']))
    expect(codes('bombay')).toContain('BOM')
    expect(codes('bengaluru')).toContain('BLR')
    expect(codes('bangalore')).toContain('BLR')
    expect(codes('calcutta')).toContain('CCU')
    expect(codes('delhi')).toContain('DEL')
    expect(codes('são paulo')[0]).toBe('SAO')
    expect(codes('sao paulo')[0]).toBe('SAO')
  })

  it('returns nothing for empty input and caps the list', () => {
    expect(searchPlaces('  ', airports)).toEqual([])
    expect(searchPlaces('a', airports).length).toBeLessThanOrEqual(8)
  })
})

describe('findPlace and airportsFor', () => {
  it('describes a city group and expands it', () => {
    expect(findPlace('nyc', airports)).toMatchObject({ kind: 'city', title: 'New York (all airports)', airports: ['JFK', 'EWR', 'LGA'] })
    expect(airportsFor('LON')).toEqual(['LHR', 'LGW', 'LCY', 'STN', 'LTN', 'SEN'])
    expect(airportsFor('del')).toEqual(['DEL'])
  })

  it('describes a single airport', () => {
    expect(findPlace('BOM', airports)).toMatchObject({ kind: 'airport', code: 'BOM', title: 'Mumbai' })
  })
})
