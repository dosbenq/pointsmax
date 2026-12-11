#!/usr/bin/env node
// Draws the map's first frame as two small static SVGs, so a visitor sees the
// world at first paint, before any script runs; the live map (renderer.ts)
// replaces them as soon as it has drawn.
//
//   node scripts/geo/world-frames.mjs          write public/geo/world-{wide,narrow}.svg
//   node scripts/geo/world-frames.mjs --check  exit 1 if they are out of date
//
// They follow the renderer's World lens exactly: Equal Earth rotated 12° east,
// no Antarctica, sea, graticule, land with hairline borders (India one step
// stronger). "wide" is the whole world fitted (desktop); "narrow" is the phone
// frame (a 366 x 373 box, 56° S to 74° N filling the height, centred on Delhi,
// the default home). Colours are the tokens' values (an <img> or a CSS
// background cannot read CSS variables).
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo'
import { feature, merge, mesh } from 'topojson-client'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const topo = JSON.parse(readFileSync(path.join(ROOT, 'public/geo/countries.json'), 'utf8'))
const countries = feature(topo, topo.objects.countries).features
const T = { sunken: '#EDEEE8', raised: '#FFFFFF', rule: '#E1E3DD', ruleStrong: '#C5CAC3' }
const DELHI = [77.209, 28.6139]

/** Coarsens a d3 path string for a first frame: whole pixels, points closer than `tol` px dropped, rings under three points dropped. */
function coarse(d, tol) {
  let out = ''
  for (const ring of d.split('M').filter(Boolean)) {
    const closed = ring.endsWith('Z')
    const pts = (closed ? ring.slice(0, -1) : ring).split('L').map((xy) => xy.split(',').map(Number))
    const kept = []
    for (const [x, y] of pts) {
      const last = kept[kept.length - 1]
      if (!last || Math.hypot(x - last[0], y - last[1]) >= tol) kept.push([x, y])
    }
    if (kept.length < 3) continue
    out += 'M' + kept.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L') + (closed ? 'Z' : '')
  }
  return out
}

function frame(W, H, narrow) {
  const pad = narrow ? 10 : 18
  const proj = geoEqualEarth().rotate([-12, 0]).precision(0.5)
  proj.fitExtent([[pad, pad], [W - pad, H - pad]], { type: 'Sphere' })
  if (narrow) {
    const fit = proj.scale()
    const band = proj([0, -56])[1] - proj([0, 74])[1]
    const k = Math.max(1, (H - 2 * pad) / band)
    const p = proj(DELHI)
    const [tx, ty] = proj.translate()
    proj.scale(fit * k).translate([p[0] - (p[0] - tx) * k, p[1] - (p[1] - ty) * k])
    const hx = proj(DELHI)[0]
    proj.translate([proj.translate()[0] + W / 2 - hx, proj.translate()[1]])
    // clamp, as the renderer does: edge to edge when larger than the box
    const b = geoPath(proj).bounds({ type: 'Sphere' })
    let dx = 0, dy = 0
    if (b[0][0] > 0) dx = -b[0][0]
    else if (b[1][0] < W) dx = W - b[1][0]
    if (b[0][1] > 0) dy = -b[0][1]
    else if (b[1][1] < H) dy = H - b[1][1]
    proj.translate([proj.translate()[0] + dx, proj.translate()[1] + dy])
  }
  const path = geoPath(proj).digits(1)
  // Leave out what is off the box or smaller than a pixel.
  const visible = countries.filter((f) => {
    const [[x0, y0], [x1, y1]] = geoPath(proj).bounds(f)
    return x1 >= 0 && y1 >= 0 && x0 <= W && y0 <= H && (x1 - x0) * (y1 - y0) > 0.6
  })
  // Land as one silhouette and each border once (a mesh), not every country's outline: half the bytes.
  const ids = new Set(visible.map((f) => f.id))
  const geoms = topo.objects.countries.geometries.filter((g) => ids.has(g.id))
  const tol = narrow ? 2 : 2.5
  const land = coarse(path(merge(topo, geoms)), tol)
  const borders = coarse(path(mesh(topo, { type: 'GeometryCollection', geometries: geoms }, (a, b) => a !== b && a.id !== '356' && b.id !== '356')), tol)
  const india = coarse(path(mesh(topo, topo.objects.countries, (a, b) => a.id === '356' || b.id === '356')), tol)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">` +
    `<path d="${path({ type: 'Sphere' })}" fill="${T.sunken}"/>` +
    `<path d="${coarse(path(geoGraticule10()), 10)}" fill="none" stroke="${T.raised}" stroke-width="0.6" stroke-opacity="0.9"/>` +
    `<path d="${land}" fill="${T.raised}" stroke="${T.rule}" stroke-width="0.6" stroke-linejoin="round"/>` +
    `<path d="${borders}" fill="none" stroke="${T.rule}" stroke-width="0.6" stroke-linejoin="round"/>` +
    `<path d="${india}" fill="none" stroke="${T.ruleStrong}" stroke-width="0.6" stroke-linejoin="round"/>` +
    '</svg>\n'
}

const out = {
  'public/geo/world-wide.svg': frame(1000, 520, false),
  'public/geo/world-narrow.svg': frame(366, 373, true),
}
const check = process.argv.includes('--check')
let stale = 0
for (const [file, svg] of Object.entries(out)) {
  const full = path.join(ROOT, file)
  if (check) {
    let now = ''
    try { now = readFileSync(full, 'utf8') } catch {}
    if (now !== svg) { console.error(`${file} is out of date: run node scripts/geo/world-frames.mjs`); stale++ }
  } else {
    writeFileSync(full, svg)
    console.log(`wrote ${file} (${svg.length} bytes)`)
  }
}
if (stale) process.exit(1)
