// Great-circle geometry for the map: the distance and the direction a flight
// leaves in. Pure; no d3, so the list and the card can use it without the
// renderer.

export const EARTH_KM = 6371.0088
const RAD = Math.PI / 180

export interface LatLon {
  lat: number
  lon: number
}

/** Great-circle distance in km (haversine on the mean earth radius). */
export function distanceKm(a: LatLon, b: LatLon): number {
  const dLat = (b.lat - a.lat) * RAD
  const dLon = (b.lon - a.lon) * RAD
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** The initial bearing of the great circle from a to b, in degrees clockwise from north (0 to 360). */
export function bearingDeg(a: LatLon, b: LatLon): number {
  const f1 = a.lat * RAD
  const f2 = b.lat * RAD
  const dl = (b.lon - a.lon) * RAD
  const y = Math.sin(dl) * Math.cos(f2)
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)
  return (Math.atan2(y, x) / RAD + 360) % 360
}

const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const
export type Compass = (typeof POINTS)[number]

/** The nearest of the eight compass points to a bearing. */
export function compass(deg: number): Compass {
  return POINTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]
}

/** Distances read better rounded: to 10 km (a city centre is not an airport). */
export function roundKm(km: number): number {
  return Math.round(km / 10) * 10
}
