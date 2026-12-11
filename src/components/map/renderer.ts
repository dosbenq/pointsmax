// The drawn map: Natural Earth country shapes (India's official boundary, see
// scripts/geo/countries.mjs) projected in the browser with d3-geo and drawn
// as SVG. No tiles, nothing from another origin. Loaded lazily by MapApp.
//
// Three lenses on the same places:
//   world  Equal Earth (equal-area, the familiar world map), rotated 12° east
//          so every listed city keeps its continent whole
//   home   azimuthal equidistant centred on home: every straight line from home
//          is the real great-circle route and the rings are true distance
//   globe  orthographic, drag to turn
//
// Plain DOM and SVG, no React per frame. The base (sea, graticule, rings,
// land) is re-projected only when the scale, rotation or tints change; a pan
// just translates it, so dragging stays cheap on a slow phone.

import { geoAzimuthalEquidistant, geoCircle, geoDistance, geoEqualEarth, geoGraticule10, geoOrthographic, geoPath, type GeoPermissibleObjects, type GeoProjection } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Feature, Geometry } from 'geojson'
import type { Topology, GeometryCollection } from 'topojson-specification'
import { EARTH_KM } from '@/lib/geo/geo'
import type { Home } from '@/lib/geo/places'
import type { PlaceRow, Reach } from './model'

export type Lens = 'world' | 'home' | 'globe'

export interface MapView {
  home: Home
  rows: readonly (PlaceRow & { visible: boolean })[]
  selected: string | null
  beenCountries: readonly string[]
}

export interface MapHandle {
  update(view: MapView): void
  setLens(lens: Lens): void
  focus(id: string): void
  /** Where a place is on screen (px in the map box), or null when it is not drawn. */
  pos(id: string): [number, number] | null
  zoom(dir: 'in' | 'out' | 'reset'): void
  destroy(): void
}

export interface MapOptions {
  lens: Lens
  topology: Promise<unknown>
  onSelect(id: string): void
  /** Called once, after the land is first drawn. */
  onDrawn?(): void
}

type Country = Feature<Geometry, unknown> & { id?: string | number }
type Pt = [number, number]

const NS = 'http://www.w3.org/2000/svg'
const R2D = 180 / Math.PI
const FIT_KM = 13000 // the From home disc reaches 13,000 km: every listed place fits
const RINGS = [2500, 5000, 7500, 10000]
const HOME_COUNTRY = '356'
const kmText = new Intl.NumberFormat('en-IN')

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element): SVGElementTagNameMap[K] {
  const n = document.createElementNS(NS, tag)
  for (const k in attrs) n.setAttribute(k, String(attrs[k]))
  if (parent) parent.appendChild(n)
  return n
}

/** The identity's colours, read from the tokens (R G B triplets) so the map never carries its own. */
function palette(host: HTMLElement) {
  const s = getComputedStyle(host)
  const c = (name: string, alpha?: number) => {
    const v = s.getPropertyValue(name).trim() || '0 0 0'
    return alpha === undefined ? `rgb(${v})` : `rgb(${v} / ${alpha})`
  }
  return {
    jade: c('--pm-brand'),
    jadeTint: c('--pm-brand', 0.13),
    jadeLine: c('--pm-brand', 0.35),
    jadeHalo: c('--pm-brand', 0.14),
    mint: c('--pm-brand-mint'),
    ink: c('--pm-fg'),
    inkSoft: c('--pm-fg-soft'),
    muted: c('--pm-fg-muted'),
    field: c('--pm-field'),
    rule: c('--pm-rule'),
    ruleStrong: c('--pm-rule-strong'),
    sunken: c('--pm-sunken'),
    white: c('--pm-raised'),
    font: s.fontFamily,
  }
}

export function createMap(host: HTMLElement, opts: MapOptions): MapHandle {
  const C = palette(host)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const svg = svgEl('svg', { 'aria-hidden': 'true', focusable: 'false', class: 'mp-svg' })
  host.appendChild(svg)

  const gBase = svgEl('g', {}, svg)
  const gSea = svgEl('path', { fill: C.sunken }, gBase)
  const gGrat = svgEl('path', { fill: 'none', stroke: C.white, 'stroke-width': 0.6, 'stroke-opacity': 0.9 }, gBase)
  const gRings = svgEl('g', {}, gBase)
  const gLand = svgEl('g', {}, gBase)
  const gOutline = svgEl('path', { fill: 'none', stroke: C.ruleStrong, 'stroke-width': 1 }, gBase)
  const gRingLbl = svgEl('g', {}, gBase)
  const gArcs = svgEl('g', { fill: 'none', 'stroke-linecap': 'round' }, svg)
  const gDots = svgEl('g', {}, svg)
  const gLabels = svgEl('g', {}, svg)
  const gHits = svgEl('g', { fill: 'transparent' }, svg)

  let W = 0
  let H = 0
  let v: MapView | null = null
  let lens: Lens = opts.lens
  let proj: GeoProjection | null = null
  let fitScale = 1
  let countries: Country[] = []
  let landPaths: SVGPathElement[] = []
  let baseKey = ''
  let baseT: Pt = [0, 0]
  let raf = 0
  let drawnOnce = false
  let hovered: string | null = null
  let destroyed = false
  let ringBoxes: { x: number; y: number; w: number; h: number }[] = []

  const ctx2d = document.createElement('canvas').getContext('2d')
  const textW = (t: string, weight: number, size: number) => {
    if (!ctx2d) return t.length * size * 0.55
    ctx2d.font = `${weight} ${size}px ${C.font}`
    return ctx2d.measureText(t).width
  }

  opts.topology.then((raw) => {
    if (destroyed || !raw) return
    const topo = raw as Topology<{ countries: GeometryCollection }>
    const fc = feature(topo, topo.objects.countries) as unknown as { features: Country[] }
    countries = fc.features
    landPaths = countries.map(() => svgEl('path', { 'stroke-width': 0.6, 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' }, gLand))
    baseKey = ''
    schedule()
  }).catch(() => {
    host.dataset.failed = ''
  })

  // ---- projections ----
  const minScale = () => fitScale

  function fit(resetRotation = true) {
    if (!v || !W || !H) return
    const pad = W < 500 ? 10 : 18
    const home = v.home
    if (lens === 'world') {
      proj = geoEqualEarth().rotate([-12, 0]).precision(0.5)
      proj.fitExtent([[pad, pad], [W - pad, H - pad]], { type: 'Sphere' })
      fitScale = proj.scale()
      // Narrow, tall boxes would show the world as a thin strip: start zoomed so
      // 56° S to 74° N fills the height, centred on home.
      const band = proj([0, -56])![1] - proj([0, 74])![1]
      const k = Math.max(1, (H - 2 * pad) / band)
      if (W / H < 1.4 && k > 1.05) {
        zoomAt(k, proj([home.lon, home.lat])!, true)
        const [hx] = proj([home.lon, home.lat])!
        const [tx, ty] = proj.translate()
        proj.translate([tx + W / 2 - hx, ty])
      }
    } else if (lens === 'home') {
      const r = Math.min(W, H) / 2 - pad - (W < 500 ? 2 : 10)
      const ang = FIT_KM / EARTH_KM
      proj = geoAzimuthalEquidistant().rotate([-home.lon, -home.lat]).clipAngle(ang * R2D).scale(r / ang).translate([W / 2, H / 2]).precision(0.5)
      fitScale = proj.scale()
    } else {
      const rot: [number, number] = resetRotation || !proj ? [-home.lon + 8, -home.lat + 4] : [proj.rotate()[0], proj.rotate()[1]]
      const r = Math.min(W, H) / 2 - pad - 6
      proj = geoOrthographic().rotate(rot).clipAngle(90).scale(r).translate([W / 2, H / 2]).precision(0.6)
      fitScale = proj.scale()
    }
    clamp()
    schedule()
  }

  function zoomAt(f: number, p: Pt, silent = false) {
    if (!proj) return
    const s = proj.scale()
    const ns = Math.max(minScale(), Math.min(s * f, minScale() * 12))
    const k = ns / s
    if (lens === 'globe') {
      proj.scale(ns)
      schedule()
      return
    }
    const [tx, ty] = proj.translate()
    proj.scale(ns).translate([p[0] - (p[0] - tx) * k, p[1] - (p[1] - ty) * k])
    clamp()
    if (!silent) schedule()
  }

  /** Keeps the map inside the box. */
  function clamp() {
    if (!proj || lens === 'globe') return
    const b = geoPath(proj).bounds({ type: 'Sphere' })
    const [tx, ty] = proj.translate()
    let dx = 0
    let dy = 0
    const bw = b[1][0] - b[0][0]
    const bh = b[1][1] - b[0][1]
    // Smaller than the box: keep it inside (so a zoom stays where it was aimed). Larger: no empty edge.
    if (bw <= W) dx = b[0][0] < 0 ? -b[0][0] : b[1][0] > W ? W - b[1][0] : 0
    else if (b[0][0] > 0) dx = -b[0][0]
    else if (b[1][0] < W) dx = W - b[1][0]
    if (bh <= H) dy = b[0][1] < 0 ? -b[0][1] : b[1][1] > H ? H - b[1][1] : 0
    else if (b[0][1] > 0) dy = -b[0][1]
    else if (b[1][1] < H) dy = H - b[1][1]
    proj.translate([tx + dx, ty + dy])
  }

  // ---- drawing ----
  function schedule() {
    if (!raf && !destroyed) raf = requestAnimationFrame(() => { raf = 0; draw() })
  }

  function onGlobe(lon: number, lat: number) {
    if (lens !== 'globe' || !proj) return true
    const r = proj.rotate()
    return geoDistance([lon, lat], [-r[0], -r[1]]) < Math.PI / 2 - 0.03
  }

  function draw() {
    if (!proj || !v) return
    const path = geoPath(proj)
    const key = [lens, proj.scale().toFixed(3), proj.rotate().map((x) => x.toFixed(3)).join(','), v.beenCountries.join('.'), v.home.id, countries.length, W, H].join('|')
    if (key === baseKey) {
      const t = proj.translate()
      gBase.setAttribute('transform', `translate(${t[0] - baseT[0]} ${t[1] - baseT[1]})`)
      drawPlaces(path)
      return
    }
    baseKey = key
    baseT = [proj.translate()[0], proj.translate()[1]]
    gBase.removeAttribute('transform')
    const sea = path({ type: 'Sphere' }) ?? ''
    gSea.setAttribute('d', sea)
    gOutline.setAttribute('d', lens === 'world' ? '' : sea)
    gGrat.setAttribute('d', lens === 'home' ? '' : path(geoGraticule10()) ?? '')
    const been = new Set(v.beenCountries)
    countries.forEach((f, i) => {
      const n = landPaths[i]
      const id = String(f.id)
      n.setAttribute('d', path(f as GeoPermissibleObjects) ?? '')
      const isBeen = been.has(id)
      n.setAttribute('fill', isBeen ? C.jadeTint : C.white)
      n.setAttribute('stroke', isBeen ? C.jadeLine : id === HOME_COUNTRY ? C.ruleStrong : C.rule)
    })
    drawRings(path)
    drawPlaces(path)
    if (!drawnOnce && countries.length) {
      drawnOnce = true
      host.dataset.drawn = ''
      performance.mark('pm-map-drawn')
      opts.onDrawn?.()
    }
  }

  function drawRings(path: ReturnType<typeof geoPath>) {
    gRings.replaceChildren()
    gRingLbl.replaceChildren()
    ringBoxes = []
    if (lens !== 'home' || !proj || !v) return
    const c: Pt = [v.home.lon, v.home.lat]
    for (const km of RINGS) {
      const d = path(geoCircle().center(c).radius((km / EARTH_KM) * R2D).precision(2)()) ?? ''
      svgEl('path', { d, fill: 'none', stroke: C.white, 'stroke-width': 1.25 }, gRings)
    }
    const [cx, cy] = proj.translate()
    const s = proj.scale()
    for (const km of RINGS) {
      const r = s * (km / EARTH_KM)
      if (cy - r < 14) continue
      const t = svgEl('text', { x: cx, y: cy - r - 4, 'text-anchor': 'middle', class: 'mp-ringlbl' }, gRingLbl)
      t.textContent = `${kmText.format(km)} km`
      ringBoxes.push({ x: cx - 28, y: cy - r - 15, w: 56, h: 13 })
    }
  }

  function dot(g: SVGGElement, p: PlaceRow, x: number, y: number, sel: boolean) {
    const big = W >= 700 ? 1 : 0.9
    if (sel) svgEl('circle', { cx: x, cy: y, r: 12 * big, fill: C.jadeHalo }, g)
    const reach: Reach | null = p.reach
    if (reach === 'in') svgEl('circle', { cx: x, cy: y, r: 5 * big, fill: C.jade, stroke: C.white, 'stroke-width': 1.5 }, g)
    else if (reach === 'almost') {
      const r = 4.4 * big
      svgEl('circle', { cx: x, cy: y, r: r + 1.2, fill: C.white }, g)
      svgEl('circle', { cx: x, cy: y, r, fill: C.white, stroke: C.jade, 'stroke-width': 1.6 }, g)
      svgEl('path', { d: `M${x - r} ${y}a${r} ${r} 0 0 0 ${2 * r} 0z`, fill: C.jade }, g)
    } else if (reach === 'out') svgEl('circle', { cx: x, cy: y, r: 3.4 * big, fill: C.muted, stroke: C.white, 'stroke-width': 1.2 }, g)
    else if (reach === 'none') svgEl('circle', { cx: x, cy: y, r: 3.4 * big, fill: C.white, stroke: C.field, 'stroke-width': 1.3 }, g)
    // No reach supplied (before the trip engine): a plain place marker.
    else svgEl('circle', { cx: x, cy: y, r: 3.8 * big, fill: C.white, stroke: p.been || p.want || sel ? C.ink : C.inkSoft, 'stroke-width': 1.6 }, g)
    if (sel) svgEl('circle', { cx: x, cy: y, r: 8.5 * big, fill: 'none', stroke: C.ink, 'stroke-width': 1.5 }, g)
    // Marks: small badges, the same icons as the list and the card.
    const bx = x + 6.5
    let by = y - 6.5
    if (p.been) {
      svgEl('circle', { cx: bx, cy: by, r: 5.4, fill: C.ink, stroke: C.white, 'stroke-width': 1.2 }, g)
      svgEl('path', { d: `M${bx - 2.4} ${by + 0.1}l1.6 1.7 3.2-3.5`, fill: 'none', stroke: C.white, 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g)
      by += 11
    }
    if (p.want) {
      svgEl('circle', { cx: bx, cy: by, r: 5.4, fill: C.white, stroke: C.ink, 'stroke-width': 1.2 }, g)
      svgEl('path', { d: `M${bx - 1.9} ${by - 2.6}h3.8v5.2l-1.9-1.4-1.9 1.4z`, fill: C.ink }, g)
    }
  }

  type Drawn = { p: PlaceRow; x: number; y: number; sel: boolean }

  function drawPlaces(path: ReturnType<typeof geoPath>) {
    if (!proj || !v) return
    gArcs.replaceChildren()
    gDots.replaceChildren()
    gHits.replaceChildren()
    gLabels.replaceChildren()
    const home: Pt = [v.home.lon, v.home.lat]
    const shown = v.rows.filter((p) => p.visible || p.id === v!.selected)
    // Arcs: within reach solid jade, almost dotted jade; before reach exists,
    // dotted ink to the places you want to go; the open place in ink.
    const order = (p: PlaceRow) => (p.id === v!.selected ? 9 : p.reach === 'in' ? 3 : p.reach === 'almost' ? 2 : p.want ? 1 : 0)
    for (const p of [...shown].sort((a, b) => order(a) - order(b))) {
      const sel = p.id === v.selected
      const a: Record<string, string | number> = {}
      if (p.reach === 'in') Object.assign(a, { stroke: C.jade, 'stroke-width': 1.3, 'stroke-opacity': 0.55 })
      else if (p.reach === 'almost') Object.assign(a, { stroke: C.jade, 'stroke-width': 1.2, 'stroke-opacity': 0.5, 'stroke-dasharray': '1 4' })
      else if (p.want && p.reach === null) Object.assign(a, { stroke: C.ink, 'stroke-width': 1.3, 'stroke-opacity': 0.45, 'stroke-dasharray': '1 4' })
      if (sel) Object.assign(a, { stroke: C.ink, 'stroke-width': 1.75, 'stroke-opacity': 0.9, 'stroke-dasharray': p.reach === 'in' ? 'none' : p.want || p.reach === 'almost' ? '1 4' : 'none' })
      if (!a.stroke) continue
      const d = path({ type: 'LineString', coordinates: [home, [p.lon, p.lat]] })
      if (!d) continue
      svgEl('path', { d, ...a }, gArcs)
    }
    // Dots, far to near so the near ones sit on top; the open place last.
    const pts: Drawn[] = []
    const sorted = [...shown].sort((a, b) => Number(a.id === v!.selected) - Number(b.id === v!.selected) || b.km - a.km)
    const hitR = W < 500 ? 12 : 11
    for (const p of sorted) {
      if (!onGlobe(p.lon, p.lat)) continue
      const xy = proj([p.lon, p.lat])
      if (!xy || xy[0] < -20 || xy[0] > W + 20 || xy[1] < -20 || xy[1] > H + 20) continue
      const sel = p.id === v.selected
      dot(svgEl('g', {}, gDots), p, xy[0], xy[1], sel)
      const hit = svgEl('circle', { cx: xy[0], cy: xy[1], r: hitR, class: 'mp-hit', 'data-id': p.id }, gHits)
      hit.addEventListener('pointerenter', () => hover(p.id, true))
      hit.addEventListener('pointerleave', () => hover(p.id, false))
      pts.push({ p, x: xy[0], y: xy[1], sel })
    }
    const hxy = onGlobe(home[0], home[1]) ? proj(home) : null
    if (hxy) {
      svgEl('circle', { cx: hxy[0], cy: hxy[1], r: 7.5, fill: C.ink, stroke: C.white, 'stroke-width': 2 }, gDots)
      svgEl('circle', { cx: hxy[0], cy: hxy[1], r: 2.8, fill: C.mint }, gDots)
    }
    labels(pts, hxy as Pt | null)
  }

  function hover(id: string, on: boolean) {
    hovered = on ? id : hovered === id ? null : hovered
    schedule()
  }

  /** Our own labels, placed greedily in priority order; whatever collides is skipped. */
  function labels(pts: Drawn[], hxy: Pt | null) {
    if (!proj || !v) return
    type Box = { x: number; y: number; w: number; h: number }
    const boxes: Box[] = []
    const hits = (b: Box) => boxes.some((o) => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y)
    for (const q of pts) boxes.push({ x: q.x - 5, y: q.y - 5, w: 10, h: 10 })
    // Ring labels are drawn with the base, which a pan translates: shift their boxes with it.
    const t = proj.translate()
    for (const rb of ringBoxes) boxes.push({ ...rb, x: rb.x + t[0] - baseT[0], y: rb.y + t[1] - baseT[1] })
    if (hxy) boxes.push({ x: hxy[0] - 8, y: hxy[1] - 8, w: 16, h: 16 })
    const narrow = W < 500
    boxes.push({ x: W - (narrow ? 52 : 64), y: 0, w: 64, h: narrow ? 128 : 146 }) // the zoom buttons
    const k = proj.scale() / fitScale
    const rank = (q: Drawn) => (q.sel || q.p.id === hovered ? 0 : q.p.been || q.p.want ? 1 : q.p.reach === 'in' ? 2 : q.p.reach === 'almost' ? 3 : 4)
    const wanted = pts
      .filter((q) => {
        const r = rank(q)
        // On a phone at the widest view only the marked places are named; zoomed in, the rest join where there is room.
        return r <= 3 || !narrow || k > 1.6 || lens !== 'world'
      })
      .sort((a, b) => rank(a) - rank(b) || a.p.km - b.p.km)
    const put = (text: string, x: number, y: number, cls: string, weight: number, size: number, force: boolean) => {
      const w = textW(text, weight, size) + 2
      const h = size + 2
      const cands: [number, number, 'start' | 'end'][] = [[x + 9, y + 4, 'start'], [x - 9, y + 4, 'end'], [x - w / 2, y - 10, 'start'], [x - w / 2, y + 18, 'start']]
      for (const [lx, ly, anchor] of cands) {
        const bx = anchor === 'end' ? lx - w : lx
        const b = { x: bx - 2, y: ly - size, w: w + 4, h: h + 1 }
        if (b.x < 2 || b.x + b.w > W - 2 || b.y < 2 || b.y + b.h > H - 2) continue
        if (!force && hits(b)) continue
        boxes.push(b)
        const t = svgEl('text', { x: lx, y: ly, 'text-anchor': anchor, class: cls }, gLabels)
        t.textContent = text
        return
      }
    }
    if (hxy) put(v.home.name, hxy[0], hxy[1], 'mp-lbl mp-lbl--home', 650, 13, true)
    for (const q of wanted) {
      const quiet = q.p.reach === 'out' || q.p.reach === 'none' || (q.p.reach === null && !q.sel && !q.p.been && !q.p.want && q.p.id !== hovered)
      put(q.p.name, q.x, q.y, `mp-lbl${q.sel ? ' mp-lbl--sel' : ''}${quiet ? ' mp-lbl--quiet' : ''}`, q.sel ? 650 : 500, 12, q.sel)
    }
  }

  // ---- interaction: drag, wheel, pinch, keys ----
  const ptrs = new Map<number, Pt>()
  let drag: { x: number; y: number; t: Pt; r: [number, number, number] | null; target: string | null; pinch?: number } | null = null
  let moved = false
  const local = (e: PointerEvent | WheelEvent): Pt => {
    const r = host.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const onDown = (e: PointerEvent) => {
    if (!proj || e.button > 0) return
    host.setPointerCapture?.(e.pointerId)
    ptrs.set(e.pointerId, local(e))
    moved = false
    const target = (e.target as Element | null)?.closest?.('[data-id]')?.getAttribute('data-id') ?? null
    const t = proj.translate()
    const r = proj.rotate()
    drag = { x: e.clientX, y: e.clientY, t: [t[0], t[1]], r: lens === 'globe' ? [r[0], r[1], r[2]] : null, target }
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()]
      drag.pinch = Math.hypot(a[0] - b[0], a[1] - b[1])
    }
  }
  const onMove = (e: PointerEvent) => {
    if (!drag || !proj || !ptrs.has(e.pointerId)) return
    ptrs.set(e.pointerId, local(e))
    if (ptrs.size === 2 && drag.pinch) {
      const [a, b] = [...ptrs.values()]
      const d = Math.hypot(a[0] - b[0], a[1] - b[1])
      zoomAt(d / drag.pinch, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])
      drag.pinch = d
      moved = true
      return
    }
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true
    if (!moved) return
    if (lens === 'globe' && drag.r) {
      const s = 70 / proj.scale()
      proj.rotate([drag.r[0] + dx * s, Math.max(-75, Math.min(75, drag.r[1] - dy * s)), 0])
    } else {
      proj.translate([drag.t[0] + dx, drag.t[1] + dy])
      clamp()
    }
    schedule()
  }
  const onUp = (e: PointerEvent) => {
    ptrs.delete(e.pointerId)
    if (drag && !moved && drag.target && ptrs.size === 0) opts.onSelect(drag.target)
    if (ptrs.size === 0) drag = null
  }
  const onWheel = (e: WheelEvent) => {
    if (!proj) return
    e.preventDefault()
    zoomAt(Math.exp(-e.deltaY * 0.0022), local(e))
  }
  const onKey = (e: KeyboardEvent) => {
    if (!proj) return
    const step = 60
    const m = ({ ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] } as Record<string, Pt>)[e.key]
    if (m) {
      e.preventDefault()
      if (lens === 'globe') {
        const r = proj.rotate()
        proj.rotate([r[0] + m[0] / 6, Math.max(-75, Math.min(75, r[1] - m[1] / 6))])
      } else {
        const t = proj.translate()
        proj.translate([t[0] + m[0], t[1] + m[1]])
        clamp()
      }
      schedule()
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      zoomAt(1.4, [W / 2, H / 2])
    } else if (e.key === '-') {
      e.preventDefault()
      zoomAt(1 / 1.4, [W / 2, H / 2])
    }
  }
  host.addEventListener('pointerdown', onDown)
  host.addEventListener('pointermove', onMove)
  host.addEventListener('pointerup', onUp)
  host.addEventListener('pointercancel', onUp)
  host.addEventListener('wheel', onWheel, { passive: false })
  host.addEventListener('keydown', onKey)

  const ro = new ResizeObserver(() => {
    const r = host.getBoundingClientRect()
    if (Math.abs(r.width - W) < 1 && Math.abs(r.height - H) < 1) return
    W = r.width
    H = r.height
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
    fit(true)
  })
  ro.observe(host)

  function animate(step: (t: number) => void) {
    if (reduced) {
      step(1)
      schedule()
      return
    }
    const start = performance.now()
    const dur = 420
    const tick = (now: number) => {
      if (destroyed) return
      const t = Math.min(1, (now - start) / dur)
      step(1 - Math.pow(1 - t, 3))
      draw()
      if (t < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }

  /** Moves the map to a place you chose, unless it is already well in view. */
  function focus(id: string) {
    const p = v?.rows.find((x) => x.id === id)
    if (!p || !proj) return
    if (lens === 'globe') {
      const from = proj.rotate()
      const to: [number, number] = [-p.lon, Math.max(-60, Math.min(60, -p.lat))]
      if (onGlobe(p.lon, p.lat) && geoDistance([p.lon, p.lat], [-from[0], -from[1]]) < 1.0) return
      let dl = to[0] - from[0]
      dl = ((dl + 540) % 360) - 180
      animate((t) => proj!.rotate([from[0] + dl * t, from[1] + (to[1] - from[1]) * t]))
      return
    }
    const xy = proj([p.lon, p.lat])
    if (!xy) return
    // The part of the box nothing covers: the zoom buttons sit top right, the legend bottom left.
    const narrow = W < 500
    const safe = { l: narrow ? 36 : 80, r: W - (narrow ? 60 : 84), t: narrow ? 36 : 70, b: H - (narrow ? 36 : 80) }
    if (xy[0] > safe.l && xy[0] < safe.r && xy[1] > safe.t && xy[1] < safe.b) return
    const t0 = proj.translate()
    const target: Pt = [t0[0] + (safe.l + safe.r) / 2 - xy[0], t0[1] + (safe.t + safe.b) / 2 - xy[1]]
    animate((t) => {
      proj!.translate([t0[0] + (target[0] - t0[0]) * t, t0[1] + (target[1] - t0[1]) * t])
      clamp()
    })
  }

  return {
    update(next) {
      const refit = !v || v.home.id !== next.home.id
      v = next
      if (refit) fit(true)
      else schedule()
    },
    setLens(next) {
      if (next === lens) return
      lens = next
      baseKey = ''
      fit(true)
    },
    focus,
    pos(id) {
      const p = v?.rows.find((x) => x.id === id)
      if (!p || !proj || !onGlobe(p.lon, p.lat)) return null
      const xy = proj([p.lon, p.lat])
      return xy ? [xy[0], xy[1]] : null
    },
    zoom(dir) {
      if (!proj) return
      if (dir === 'reset') fit(true)
      else zoomAt(dir === 'in' ? 1.5 : 1 / 1.5, [W / 2, H / 2])
    },
    destroy() {
      destroyed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      host.removeEventListener('pointerdown', onDown)
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerup', onUp)
      host.removeEventListener('pointercancel', onUp)
      host.removeEventListener('wheel', onWheel)
      host.removeEventListener('keydown', onKey)
      svg.remove()
    },
  }
}
