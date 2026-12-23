'use client'

// A small still map: the world in the site's own shapes, the countries paid in
// tinted jade, a point on each place. Decorates the list beside it. The full map with its controls is /map.

import { useEffect, useMemo, useState } from 'react'
import { geoEqualEarth, geoPath, type GeoProjection } from 'd3-geo'
import { feature } from 'topojson-client'
import type { FeatureCollection, Geometry } from 'geojson'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { Place } from '@/lib/geo/places'

const [W, H] = [720, 340]

let shapes: Promise<FeatureCollection<Geometry>> | null = null
const load = () =>
  (shapes ??= fetch('/geo/countries.json')
    .then((r) => r.json() as Promise<Topology>)
    .then((t) => feature(t, Object.values(t.objects)[0] as GeometryCollection) as FeatureCollection<Geometry>))

/** The world from Delhi to the places, with air around them: near trips are seen up close, far ones pull the frame back. */
function frame(places: Place[]): GeoProjection {
  const [lons, lats] = [[77, ...places.map((p) => p.lon)], [23, ...places.map((p) => p.lat)]]
  const wide = (v: number[], least: number): [number, number] => {
    const [from, to] = [Math.min(...v), Math.max(...v)]
    const pad = Math.max((least - (to - from)) / 2, (to - from) * 0.18)
    return [from - pad, to + pad]
  }
  const [west, east] = wide(lons, 70)
  const [south, north] = wide(lats, 46)
  const p = geoEqualEarth().rotate([-(west + east) / 2, 0])
  if (east - west > 200) return p.fitExtent([[6, 6], [W - 6, H - 6]], { type: 'Sphere' })
  return p.fitExtent([[0, 0], [W, H]], { type: 'MultiPoint', coordinates: [[west, south], [west, north], [east, south], [east, north]] })
}

export function TripMap({ places }: { places: Place[] }) {
  const [world, setWorld] = useState<FeatureCollection<Geometry> | null>(null)
  useEffect(() => {
    let here = true
    load().then((w) => here && setWorld(w)).catch(() => {
      shapes = null
    })
    return () => {
      here = false
    }
  }, [])
  const projection = useMemo(() => frame(places), [places])
  const countries = new Set(places.map((p) => p.isoN))
  const path = geoPath(projection)
  const points = places.flatMap((p) => {
    const at = projection([p.lon, p.lat])
    return at ? [{ id: p.id, name: p.name, at }] : []
  })
  return (
    <svg className="mo-map" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`A map with ${places.map((p) => p.name).join(', ')} marked`}>
      {world?.features.map((f, i) => <path key={i} d={path(f) ?? ''} data-been={countries.has(String(f.id)) ? '' : undefined} />)}
      {points.map((p, i) => (
        <g key={p.id}>
          <circle cx={p.at[0]} cy={p.at[1]} r={6} />
          {/* A name only where it has room; the list beside the map has them all. */}
          {points.slice(0, i).some((o) => Math.abs(o.at[1] - p.at[1]) < 26 && Math.abs(o.at[0] - p.at[0]) < 130) ? null : <text x={p.at[0] + 12} y={p.at[1]} dy="0.35em">{p.name}</text>}
        </g>
      ))}
    </svg>
  )
}
