// The map's country shapes must draw India's official boundary (Natural Earth,
// India point of view; scripts/geo/countries.mjs). A map published in India
// may not show the boundary as controlled on the ground. These points must be
// inside India and outside its neighbours.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { geoContains } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import type { Feature, Geometry } from 'geojson'
import { describe, expect, it } from 'vitest'
import { PLACES } from './places'

const topo = JSON.parse(readFileSync(path.join(process.cwd(), 'public/geo/countries.json'), 'utf8')) as Topology<{ countries: GeometryCollection }>
const fc = feature(topo, topo.objects.countries) as unknown as { features: (Feature<Geometry> & { id?: string })[] }
const byId = (id: string) => fc.features.filter((f) => String(f.id) === id)
const inside = (id: string, lon: number, lat: number) => byId(id).some((f) => geoContains(f, [lon, lat]))

describe('country shapes', () => {
  it('draw Jammu and Kashmir, Ladakh with Aksai Chin, and Arunachal Pradesh as India', () => {
    const india: [string, number, number][] = [
      ['Srinagar', 74.8, 34.08],
      ['Leh', 77.58, 34.15],
      ['Aksai Chin', 79.3, 35.2],
      ['Gilgit', 74.31, 35.92],
      ['Muzaffarabad', 73.47, 34.37],
      ['Skardu', 75.63, 35.3],
      ['Tawang', 91.86, 27.59],
      ['Itanagar', 93.6, 27.1],
    ]
    for (const [name, lon, lat] of india) {
      expect(inside('356', lon, lat), `${name} inside India`).toBe(true)
      expect(inside('156', lon, lat), `${name} not inside China`).toBe(false)
      expect(inside('586', lon, lat), `${name} not inside Pakistan`).toBe(false)
    }
  })

  it('have no Antarctica and a shape for every place’s country', () => {
    expect(byId('010')).toHaveLength(0)
    for (const p of PLACES) expect(byId(p.isoN).length, `${p.name}, ${p.country} (${p.isoN})`).toBeGreaterThan(0)
  })
})

describe('the first frame', () => {
  it('is drawn from these shapes (node scripts/geo/world-frames.mjs)', () => {
    expect(() => execFileSync(process.execPath, ['scripts/geo/world-frames.mjs', '--check'], { stdio: 'pipe' })).not.toThrow()
  })
})
