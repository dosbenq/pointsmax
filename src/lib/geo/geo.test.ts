import { describe, expect, it } from 'vitest'
import { bearingDeg, compass, distanceKm, roundKm } from './geo'
import { HOMES, homeOf, KNOWN_PLACES, PLACES, REGIONS } from './places'

describe('distance and direction', () => {
  const del = homeOf('DEL')
  const at = (id: string) => PLACES.find((p) => p.id === id)!

  it('match published great-circle distances (within 1 %)', () => {
    // City-centre distances: Delhi-London 6,710 km, Delhi-Tokyo 5,840 km, Mumbai-Dubai 1,930 km, Delhi-New York 11,760 km.
    const near = (a: number, b: number) => expect(Math.abs(a - b) / b).toBeLessThan(0.01)
    near(distanceKm(del, at('LON')), 6710)
    near(distanceKm(del, at('TYO')), 5840)
    near(distanceKm(homeOf('BOM'), at('DXB')), 1930)
    near(distanceKm(del, at('NYC')), 11760)
  })

  it('give the direction a flight leaves in', () => {
    expect(compass(bearingDeg(del, at('LON')))).toBe('north-west')
    expect(compass(bearingDeg(del, at('NYC')))).toBe('north')
    expect(compass(bearingDeg(del, at('SYD')))).toBe('south-east')
    expect(compass(bearingDeg(del, at('DXB')))).toBe('west')
    expect(compass(359)).toBe('north')
    expect(compass(-10)).toBe('north')
    expect(roundKm(5834)).toBe(5830)
  })
})

describe('places', () => {
  it('have unique three-letter ids, real coordinates, a country code and a region', () => {
    const ids = PLACES.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of PLACES) {
      expect(p.id).toMatch(/^[A-Z]{3}$/)
      expect(p.iso2).toMatch(/^[A-Z]{2}$/)
      expect(p.isoN).toMatch(/^\d{3}$/)
      expect(Math.abs(p.lat)).toBeLessThanOrEqual(90)
      expect(Math.abs(p.lon)).toBeLessThanOrEqual(180)
      expect(p.airports.length).toBeGreaterThan(0)
      expect(REGIONS.some((r) => r.id === p.region)).toBe(true)
    }
    expect(KNOWN_PLACES.home('DEL') && KNOWN_PLACES.place('TYO') && !KNOWN_PLACES.place('DEL')).toBe(true)
    // Homes are in India.
    for (const h of HOMES) expect(h.lat > 8 && h.lat < 33 && h.lon > 68 && h.lon < 97).toBe(true)
  })
})
