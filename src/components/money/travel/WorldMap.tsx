'use client'

// The countries been to, in the site's own shapes (public/geo/countries.json,
// India's boundary as India publishes it). Pointing at a country names it and a
// click chooses it. For keyboards and screen readers the same countries are in
// the search field and the list below the map, so the picture itself is one image.

import { useEffect, useMemo, useState } from 'react'
import { geoEqualEarth, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Feature, FeatureCollection, Geometry, MultiPolygon } from 'geojson'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { countryById, type Spot } from '@/lib/geo/world'
import { useRegion } from '../region'

const [W, H] = [1000, 500]
export type ViewId = 'world' | 'americas' | 'asia' | 'europe'
/** West, south, east, north. */
const VIEWS: Record<ViewId, [number, number, number, number]> = { world: [-165, -52, 178, 78], americas: [-128, -36, -32, 52], asia: [44, -11, 146, 46], europe: [-24, 34, 45, 66] }

let shapes: Promise<FeatureCollection<Geometry>> | null = null
const load = () =>
  (shapes ??= fetch('/geo/countries.json')
    .then((r) => r.json() as Promise<Topology>)
    .then((t) => feature(t, Object.values(t.objects)[0] as GeometryCollection) as FeatureCollection<Geometry>)
    .then((w) => ({ ...w, features: w.features.flatMap(apart) })))

/** France's shape reaches to South America and the Indian Ocean: a week in Paris should not colour in Guiana. */
function apart(f: Feature<Geometry>): Feature<Geometry>[] {
  if (f.id !== '250' || f.geometry.type !== 'MultiPolygon') return [f]
  const near = (ring: number[][]) => ring[0][0] > -10 && ring[0][0] < 15 && ring[0][1] > 35
  const parts = (home: boolean) => (f.geometry as MultiPolygon).coordinates.filter((c) => near(c[0]) === home)
  return [
    { ...f, geometry: { type: 'MultiPolygon', coordinates: parts(true) } },
    { ...f, id: 'france-overseas', geometry: { type: 'MultiPolygon', coordinates: parts(false) } },
  ]
}

function frame(view: ViewId) {
  const [west, south, east, north] = VIEWS[view]
  const p = geoEqualEarth().rotate([view === 'world' ? -10 : -(west + east) / 2, 0])
  const mid = (west + east) / 2
  return p.fitExtent([[8, 8], [W - 8, H - 8]], { type: 'MultiPoint', coordinates: [west, mid, east].flatMap((lon) => [[lon, south], [lon, north]]) })
}

export interface WorldMapProps {
  view: ViewId
  /** Countries been to, by ISO number. */
  been: ReadonlySet<string>
  /** Places on a trip. */
  spots: Spot[]
  chosen: string | null
  onOver(isoN: string | null): void
  onChoose(isoN: string): void
  label: string
}

export function WorldMap({ view, been, spots, chosen, onOver, onChoose, label }: WorldMapProps) {
  const { home } = useRegion()
  const [world, setWorld] = useState<FeatureCollection<Geometry> | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let here = true
    load().then((w) => here && setWorld(w)).catch(() => {
      shapes = null
      if (here) setFailed(true)
    })
    return () => {
      here = false
    }
  }, [])
  const projection = useMemo(() => frame(view), [view])
  const land = useMemo(() => {
    const path = geoPath(projection)
    const inFrame = (d: Feature<Geometry>) => {
      const [[x0, y0], [x1, y1]] = path.bounds(d)
      return x1 > 0 && y1 > 0 && x0 < W && y0 < H
    }
    return (world?.features ?? []).filter(inFrame).map((f, i) => ({ key: i, id: String(f.id), d: path(f) ?? '', small: path.area(f) < 30 }))
  }, [world, projection])
  if (failed) return <p className="mt-map__failed">The map did not load. Your countries are listed below.</p>

  const at = (lon: number, lat: number) => projection([lon, lat])
  // A country too small to see gets a dot, unless a place on a trip already marks it.
  const marked = new Set(spots.map((s) => s.isoN))
  const dots = land.filter((l) => l.small && been.has(l.id) && !marked.has(l.id) && countryById.has(l.id)).map((l) => l.id)
  const state = (id: string) => (id === home ? 'home' : been.has(id) ? 'been' : undefined)
  return (
    <svg className="mt-map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} onPointerLeave={() => onOver(null)}>
      {land.map((l) => (
        <path
          key={l.key}
          d={l.d}
          data-state={state(l.id)}
          data-chosen={l.id === chosen ? '' : undefined}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') onOver(countryById.has(l.id) ? l.id : null) }}
          onClick={() => { if (countryById.has(l.id)) onChoose(l.id) }}
        />
      ))}
      {/* Drawn again on top, so its whole edge shows. */}
      {land.filter((l) => l.id === chosen).map((l) => <path key={`c${l.key}`} d={l.d} data-ring="" />)}
      {[...new Set(dots)].map((id) => {
        const c = countryById.get(id)!
        const p = at(c.lon, c.lat)
        return p ? <circle key={id} cx={p[0]} cy={p[1]} r={5} data-country="" onClick={() => onChoose(id)} /> : null
      })}
      {spots.map((s) => {
        const p = at(s.lon, s.lat)
        return p ? <circle key={s.id} cx={p[0]} cy={p[1]} r={6} onPointerEnter={() => onOver(s.isoN)} onClick={() => onChoose(s.isoN)} /> : null
      })}
    </svg>
  )
}
