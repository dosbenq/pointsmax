#!/usr/bin/env node
// Generates PointsMax programme emblems from src/components/guide/art/emblems/marks.data.json.
//
//   node scripts/art/programme-marks.mjs          write marks.generated.ts and public/art/marks/<slug>.svg
//   node scripts/art/programme-marks.mjs --check  exit 1 if either is missing or out of date
//
// One grammar for every mark, drawn on a 64 x 64 grid:
//   airline  a roundel (r 31) carrying a swept tail fin; the motif lives inside the fin
//   hotel    an arched tablet carrying a doorway; the motif lives inside the doorway
//   other    a roundel with a compass point
// Each mark has two drawings: "lo" (bold, two or three elements, for 16 to 39 px) and
// "hi" (finer line work and a keyline, for 40 px and up). Colours come from the data
// file; every motif is plain geometry. Clip ids are written as __ID__ and replaced per
// instance by ProgrammeMark so many marks can share a page.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SPEC = path.join(ROOT, 'src/components/guide/art/emblems/marks.data.json')
const PROGRAMS = path.join(ROOT, 'src/data/guide/programs.json')
const OUT_TS = path.join(ROOT, 'src/components/guide/art/emblems/marks.generated.ts')
const OUT_SVG = path.join(ROOT, 'public/art/marks')

const n = (v) => Number(v.toFixed(2))

// ---- Silhouettes -------------------------------------------------------------------------
const DISC = '<circle cx="32" cy="32" r="31"/>'
const FIN = 'M13 62C20.5 43 27.5 25 32.6 11.4Q33.2 10 34.7 10H43.4Q45 10 45.1 11.6L48 62Z'
const TABLET = 'M5 59V31a27 27 0 0 1 54 0v28q0 3-3 3H8q-3 0-3-3Z'
const DOOR = 'M19.5 62V36.5a12.5 12.5 0 0 1 25 0V62Z'

/** Where each kind's motif sits: the centre of the fin or doorway, and its rough box. */
const FRAME = {
  airline: { cx: 38, cy: 36, x0: 14, x1: 48, y0: 10, y1: 62 },
  hotel: { cx: 32, cy: 46, x0: 19.5, x1: 44.5, y0: 24, y1: 62 },
  other: { cx: 32, cy: 32, x0: 4, x1: 60, y0: 4, y1: 60 },
}

// ---- Motifs ------------------------------------------------------------------------------
// Each returns SVG markup in colour `c`, drawn over the whole frame box (it is clipped to the
// fin or doorway). `lo` is the bold small-size drawing.
const sw = (lo, hiW, loW) => (lo ? loW : hiW)
const line = (d, c, w, extra = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"${extra}/>`

const MOTIFS = {
  dunes(f, c, lo) {
    let d = ''
    const rows = lo ? [38, 50] : [30, 38, 46, 54]
    for (const y of rows) d += `M${f.x0 - 4} ${y}q7 -6 14 0t14 0t14 0`
    return line(d, c, sw(lo, 2, 3.6), ' stroke-linecap="round"')
  },
  star4(f, c, lo) {
    const { cx, cy } = f
    const r = lo ? 11 : 10
    const k = lo ? 3.2 : 2.2
    const star = `M${cx} ${cy - r}L${cx + k} ${cy - k}L${cx + r} ${cy}L${cx + k} ${cy + k}L${cx} ${cy + r}L${cx - k} ${cy + k}L${cx - r} ${cy}L${cx - k} ${cy - k}Z`
    return `<path d="${star}" fill="${c}"/>` + (lo ? '' : `<circle cx="${cx}" cy="${cy}" r="14.5" stroke="${c}" stroke-width=".8" fill="none" opacity=".55"/>`)
  },
  compass(f, c, lo) {
    return MOTIFS.star4(f, c, lo) + (lo ? '' : `<circle cx="32" cy="32" r="21" stroke="${c}" stroke-width=".8" fill="none" stroke-dasharray="1 3"/>`)
  },
  dots(f, c, lo) {
    const step = lo ? 9 : 5.5
    const r = lo ? 2.4 : 1.25
    let s = ''
    for (let y = f.y0 + step / 2; y < f.y1; y += step)
      for (let x = f.x0 + ((y / step) % 2 ? step / 2 : 0); x < f.x1 + step; x += step) s += `M${n(x)} ${n(y)}h0`
    return line(s, c, r * 2, ' stroke-linecap="round"')
  },
  jali(f, c, lo) {
    // Overlapping circles on a square grid read as a quatrefoil lattice.
    const step = lo ? 14 : 9
    const r = step / 2
    let d = ''
    for (let y = f.y0; y <= f.y1 + step; y += step)
      for (let x = f.x0 - step; x <= f.x1 + step; x += step) d += `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${step} 0a${r} ${r} 0 1 0 ${-step} 0`
    return line(d, c, sw(lo, 1.3, 2.6))
  },
  slashes(f, c, lo) {
    const step = lo ? 11 : 7
    let d = ''
    for (let x = f.x0 - 30; x < f.x1 + 10; x += step) d += `M${x} ${f.y1}L${x + 30} ${f.y0}`
    return line(d, c, sw(lo, 2.2, 4))
  },
  peaks(f, c, lo) {
    let d = ''
    const rows = lo ? [44] : [36, 44, 52]
    for (const y of rows) {
      d += `M${f.x0 - 4} ${y}`
      for (let x = f.x0 - 4; x < f.x1 + 6; x += 8) d += `l4 -6l4 6`
    }
    return line(d, c, sw(lo, 1.8, 3.4), ' stroke-linejoin="round"')
  },
  ripples(f, c, lo) {
    let d = ''
    const radii = lo ? [10, 20, 30] : [6, 12, 18, 24, 30, 36]
    for (const r of radii) d += `M${14 - r} 62a${r} ${r} 0 0 1 ${2 * r} 0`
    return line(d, c, sw(lo, 1.5, 3.2))
  },
  khatam(f, c, lo) {
    const { cx, cy } = f
    const r = lo ? 10.5 : 10
    const sq = (a) => {
      const pts = [0, 1, 2, 3].map((i) => {
        const t = a + (i * Math.PI) / 2
        return `${n(cx + r * Math.cos(t))} ${n(cy + r * Math.sin(t))}`
      })
      return `M${pts.join('L')}Z`
    }
    if (lo) return `<path d="${sq(0)}${sq(Math.PI / 4)}" fill="${c}"/>`
    return line(sq(0) + sq(Math.PI / 4), c, 1.6, ' stroke-linejoin="round"') + `<circle cx="${cx}" cy="${cy}" r="3" fill="${c}"/>`
  },
  bands(f, c, lo) {
    // A red band near the tip of the fin, with a finer line beneath it at large sizes.
    return `<path d="M0 ${f.y0}H64V${f.y0 + (lo ? 13 : 11)}H0Z" fill="${c}"/>` + (lo ? '' : line(`M0 ${f.y0 + 15}H64`, c, 1.4))
  },
  weave(f, c, lo) {
    const step = lo ? 12 : 7
    let d = ''
    for (let x = -64; x < 128; x += step) d += `M${x} 0l64 64M${x} 64l64 -64`
    return line(d, c, sw(lo, 1.2, 2.6))
  },
  aurora(f, c, lo) {
    let d = ''
    const step = lo ? 7 : 4
    for (let x = f.x0 - 6; x < f.x1 + 6; x += step) d += `M${x} 64c-4 -12 6 -22 2 -34s3 -16 1 -22`
    return line(d, c, sw(lo, 1.3, 2.8), ' stroke-linecap="round"')
  },
  chevrons(f, c, lo) {
    let d = ''
    const step = lo ? 11 : 7
    for (let y = f.y0 + 6; y < f.y1 + 10; y += step) d += `M${f.x0 - 4} ${y + 8}L${f.cx} ${y}L${f.x1 + 4} ${y + 8}`
    return line(d, c, sw(lo, 2, 3.8), ' stroke-linejoin="round"')
  },
  seigaiha(f, c, lo) {
    const r = lo ? 9 : 6
    let d = ''
    let row = 0
    for (let y = f.y0 + r; y < f.y1 + r * 2; y += r * 0.9, row++) {
      for (let x = f.x0 - r * 2 + (row % 2 ? r : 0); x < f.x1 + r * 2; x += r * 2) {
        for (const k of lo ? [1] : [1, 0.6]) d += `M${n(x - r * k)} ${n(y)}a${n(r * k)} ${n(r * k)} 0 0 1 ${n(2 * r * k)} 0`
      }
    }
    return line(d, c, sw(lo, 1.2, 2.4))
  },
  pinstripe(f, c, lo) {
    let d = ''
    for (let y = f.y0 + 4; y < 64; y += lo ? 8 : 4.5) d += `M0 ${y}H64`
    return line(d, c, sw(lo, 1.2, 3))
  },
  cross(f, c, lo) {
    const pts = lo
      ? [[36, 20, 3.2], [43, 34, 3], [36, 47, 3.4], [29, 35, 2.6]]
      : [[36, 19, 2.2], [43, 33, 2], [36, 47, 2.4], [29, 34, 1.7], [39, 38, 1.1]]
    return pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('')
  },
  arcs(f, c, lo) {
    let d = ''
    for (const k of lo ? [0, 12] : [0, 6, 12, 18]) d += `M${f.x0 - 6} ${f.y1 - 4 - k}Q${f.cx} ${f.y0 + 4 - k} ${f.x1 + 10} ${f.y0 + 20 - k}`
    return line(d, c, sw(lo, 1.6, 3.4))
  },
  diamonds(f, c, lo) {
    const s = lo ? 7 : 5
    let d = ''
    for (let y = f.y0 + 6; y < f.y1; y += s * 2 + (lo ? 2 : 1.5)) d += `M${f.cx} ${y}l${s} ${s}l${-s} ${s}l${-s} ${-s}Z`
    return `<path d="${d}" fill="${c}"/>`
  },
  guilloche(f, c, lo) {
    let d = ''
    const count = lo ? 3 : 7
    for (let i = 0; i < count; i++) {
      const y = 22 + i * (lo ? 11 : 5.5)
      const a = lo ? 5 : 4
      d += `M0 ${y}q4 ${-a} 8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0`
    }
    return line(d, c, sw(lo, 1, 2.4))
  },
  halfsun(f, c, lo) {
    const { cx } = f
    const y = 48
    let rays = ''
    if (!lo) for (let i = 1; i < 8; i++) {
      const t = Math.PI + (i * Math.PI) / 8
      rays += `M${n(cx + 13 * Math.cos(t))} ${n(y + 13 * Math.sin(t))}L${n(cx + 19 * Math.cos(t))} ${n(y + 19 * Math.sin(t))}`
    }
    return `<path d="M${cx - 10} ${y}a10 10 0 0 1 20 0Z" fill="${c}"/>` + (lo ? line(`M0 ${y + 4}H64`, c, 3) : line(rays, c, 1.6, ' stroke-linecap="round"') + line(`M0 ${y + 3}H64`, c, 1.4))
  },
  tiers(f, c, lo) {
    let s = ''
    const rows = lo ? [[22, 6], [36, 11]] : [[18, 4], [27, 7], [36, 10], [45, 13]]
    for (const [y, h] of rows) s += `M${f.cx} ${y}L${f.cx + h + 6} ${y + (lo ? 10 : 7)}H${f.cx - h - 6}Z`
    return `<path d="${s}" fill="${c}"/>`
  },
  sash(f, c, lo) {
    return `<path d="M0 ${lo ? 52 : 50}L64 ${lo ? 18 : 20}V${lo ? 30 : 28}L0 ${lo ? 64 : 58}Z" fill="${c}"/>` + (lo ? '' : line('M0 64L64 34', c, 1.4))
  },
  kilim(f, c, lo) {
    // A stepped diamond, as woven into a flat rug.
    const { cx, cy } = f
    const st = lo ? 3.6 : 3
    const steps = lo ? 3 : 4
    let d = `M${cx} ${cy - st * steps}`
    for (let i = 0; i < steps; i++) d += `h${st}v${st}`
    for (let i = 0; i < steps; i++) d += `h${-st}v${st}`
    for (let i = 0; i < steps; i++) d += `h${-st}v${-st}`
    for (let i = 0; i < steps; i++) d += `h${st}v${-st}`
    d += 'Z'
    const inner = lo ? '' : `<path d="M${cx} ${cy - st * 1.5}l${st * 1.5} ${st * 1.5}l${-st * 1.5} ${st * 1.5}l${-st * 1.5} ${-st * 1.5}Z" fill="${c}"/>`
    return lo ? `<path d="${d}" fill="${c}"/>` : line(d, c, 1.5, ' stroke-linejoin="miter"') + inner
  },
  grid(f, c, lo) {
    const s = lo ? 8 : 5
    const g = lo ? 2.6 : 1.4
    let d = ''
    for (let y = f.y0 + 2; y < 64; y += s + g) for (let x = f.x0 - 4; x < f.x1 + 4; x += s + g) d += `M${n(x)} ${n(y)}h${s}v${s}h${-s}Z`
    return `<path d="${d}" fill="${c}"/>`
  },
  terraces(f, c, lo) {
    let d = ''
    const step = lo ? 9 : 5
    for (let y = f.y0 + 8; y < 70; y += step) d += `M0 ${y}c12 -8 22 6 34 -2s22 -6 30 0`
    return line(d, c, sw(lo, 1.4, 3))
  },
  spark(f, c, lo) {
    const s = (x, y, r, k) => `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`
    return `<path d="${s(f.cx, f.cy, 12, 1.4)}${lo ? '' : s(f.cx + 6, f.cy - 15, 4, 0.5) + s(f.cx - 8, f.cy + 13, 3, 0.4)}" fill="${c}"/>`
  },
  rays(f, c, lo) {
    let d = ''
    const count = lo ? 5 : 9
    for (let i = 0; i < count; i++) {
      const t = Math.PI + ((i + 0.5) * Math.PI) / count
      d += `M32 62L${n(32 + 40 * Math.cos(t))} ${n(62 + 40 * Math.sin(t))}`
    }
    return line(d, c, sw(lo, 1.6, 3.4)) + `<circle cx="32" cy="62" r="${lo ? 7 : 6}" fill="${c}"/>`
  },
  arches(f, c, lo) {
    let d = ''
    for (const k of lo ? [5] : [3.5, 7, 10.5]) d += `M${19.5 + k} 64V${36.5 + k * 0.6}a${12.5 - k} ${12.5 - k} 0 0 1 ${25 - 2 * k} 0V64`
    return line(d, c, sw(lo, 1.4, 3))
  },
  floors(f, c, lo) {
    let d = ''
    const w = lo ? 5 : 3.4
    const h = lo ? 5 : 3.6
    const gx = lo ? 3 : 2.4
    for (let y = 33; y < 60; y += h + gx) for (let x = 22; x < 43; x += w + gx) d += `M${n(x)} ${n(y)}h${w}v${h}h${-w}Z`
    return `<path d="${d}" fill="${c}"/>`
  },
  moon(f, c, lo) {
    return `<circle cx="32" cy="${lo ? 42 : 41}" r="${lo ? 6.5 : 6}" fill="${c}"/>` + (lo ? '' : line('M23 52H41M26 56H38', c, 1.4, ' stroke-linecap="round"'))
  },
  sea(f, c, lo) {
    let d = ''
    for (let y = lo ? 40 : 36; y < 64; y += lo ? 9 : 5) d += `M14 ${y}q4.5 -4 9 0t9 0t9 0t9 0`
    return line(d, c, sw(lo, 1.4, 3), ' stroke-linecap="round"')
  },
  horizon(f, c, lo) {
    let d = ''
    const rows = lo ? [40, 48, 56] : [34, 39, 44, 49, 54, 59]
    rows.forEach((y, i) => (d += `M${18 + (lo ? 0 : i)} ${y}H${46 - (lo ? 0 : i)}`))
    return line(d, c, sw(lo, 2, 3.6))
  },
  sprout(f, c, lo) {
    const d = 'M32 62V44M32 50C32 42 26 38 21 38M32 46C32 38 38 34 43 34'
    return line(d, c, sw(lo, 1.8, 3.4), ' stroke-linecap="round"') + (lo ? '' : `<circle cx="32" cy="${30}" r="2" fill="${c}"/>`)
  },
  diamond(f, c, lo) {
    const s = lo ? 9 : 8.5
    return `<path d="M32 ${46 - s}l${s} ${s}l${-s} ${s}l${-s} ${-s}Z" fill="${c}"/>` + (lo ? '' : line(`M32 ${46 - s - 5}l${s + 5} ${s + 5}l${-s - 5} ${s + 5}l${-s - 5} ${-s - 5}Z`, c, 1, ' opacity=".6"'))
  },
  moonwater(f, c, lo) {
    return `<circle cx="32" cy="38" r="${lo ? 6 : 5.5}" fill="${c}"/>` + line(lo ? 'M22 50H42M26 56H38' : 'M21 48H43M24 52H40M27 56H37M30 60H34', c, sw(lo, 1.4, 2.8), ' stroke-linecap="round"')
  },
  stamp(f, c, lo) {
    // A sun with a perforated edge, like a postage stamp.
    const r = lo ? 8 : 8.5
    let bumps = ''
    const k = lo ? 10 : 16
    for (let i = 0; i < k; i++) {
      const t = (i * 2 * Math.PI) / k
      bumps += `<circle cx="${n(32 + r * Math.cos(t))}" cy="${n(44 + r * Math.sin(t))}" r="${lo ? 2.6 : 1.7}" fill="${c}"/>`
    }
    return `<circle cx="32" cy="44" r="${r}" fill="${c}"/>${bumps}`
  },
  check(f, c, lo) {
    const s = lo ? 6.25 : 4.17
    let d = ''
    for (let row = 0; row * s < 40; row++) for (let col = row % 2; col * s < 26; col += 2) d += `M${n(19.5 + col * s)} ${n(24 + row * s)}h${n(s)}v${n(s)}h${-n(s)}Z`
    return `<path d="${d}" fill="${c}"/>`
  },
}

// ---- Assembly ----------------------------------------------------------------------------
function body(kind, spec, lo) {
  const f = FRAME[kind]
  const motif = MOTIFS[spec.motif]
  if (!motif) throw new Error(`Unknown motif ${spec.motif}`)
  const m = motif(f, spec.ac, lo)
  // Large sizes get an enamel finish: a soft light from the upper left and a little weight
  // at the base, so the mark reads as a made object rather than flat clip art.
  const sheen = lo
    ? ''
    : `<radialGradient id="__ID__s" cx="22" cy="12" r="56" gradientUnits="userSpaceOnUse"><stop stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></radialGradient>`
  const finish = lo ? '' : `<rect width="64" height="64" fill="url(#__ID__s)"/>`
  if (kind === 'airline') {
    const rim = spec.rim ? `<circle cx="32" cy="32" r="${lo ? 29.6 : 30}" stroke="${spec.fg}" stroke-width="${lo ? 2.8 : 1.6}" fill="none"/>` : ''
    return (
      `<clipPath id="__ID__o">${DISC}</clipPath><clipPath id="__ID__i"><path d="${FIN}"/></clipPath>${sheen}` +
      `<circle cx="32" cy="32" r="31" fill="${spec.bg}"/>` +
      (lo || spec.rim ? '' : `<circle cx="32" cy="32" r="27.6" stroke="${spec.fg}" stroke-opacity=".38" stroke-width=".7" fill="none"/>`) +
      `<g clip-path="url(#__ID__o)"><path d="${FIN}" fill="${spec.fg}"/><g clip-path="url(#__ID__i)">${m}</g>` +
      `<path d="M0 55H64V64H0Z" fill="#000" fill-opacity="${lo ? '.14' : '.12'}"/>${finish}</g>${rim}`
    )
  }
  if (kind === 'hotel') {
    const rim = spec.rim ? `<path d="${TABLET}" stroke="${spec.fg}" stroke-width="${lo ? 2.8 : 1.6}" fill="none" clip-path="url(#__ID__o)"/>` : ''
    return (
      `<clipPath id="__ID__o"><path d="${TABLET}"/></clipPath><clipPath id="__ID__i"><path d="${DOOR}"/></clipPath>${sheen}` +
      `<path d="${TABLET}" fill="${spec.bg}"/>` +
      (lo || spec.rim ? '' : `<path d="M8.6 62V31a23.4 23.4 0 0 1 46.8 0V62" stroke="${spec.fg}" stroke-opacity=".38" stroke-width=".7" fill="none"/>`) +
      `<g clip-path="url(#__ID__o)"><path d="${DOOR}" fill="${spec.fg}"/><g clip-path="url(#__ID__i)">${m}</g>${finish}</g>${rim}`
    )
  }
  return (
    `<clipPath id="__ID__o">${DISC}</clipPath>` +
    `<circle cx="32" cy="32" r="31" fill="${spec.bg}"/><g clip-path="url(#__ID__o)">${MOTIFS.compass(f, spec.fg, lo)}</g>`
  )
}

/** The path that traces the silhouette, for keylines and focus rings. */
const OUTLINE = { airline: 'M32 1a31 31 0 1 1 0 62a31 31 0 1 1 0-62Z', other: 'M32 1a31 31 0 1 1 0 62a31 31 0 1 1 0-62Z', hotel: TABLET }

function build() {
  const data = JSON.parse(readFileSync(SPEC, 'utf8'))
  const programs = JSON.parse(readFileSync(PROGRAMS, 'utf8'))
  const marks = {}
  for (const p of programs) {
    const spec = data.marks[p.slug] ?? data.fallback[p.kind] ?? data.fallback.other
    if (!data.marks[p.slug]) console.warn(`No emblem for ${p.slug}; using the ${p.kind} fallback`)
    const kind = p.kind === 'hotel' ? 'hotel' : 'airline'
    marks[p.slug] = { name: p.name, kind, alliance: p.alliance ?? null, bg: spec.bg, fg: spec.fg, motif: spec.motif, lo: body(kind, spec, true), hi: body(kind, spec, false) }
  }
  const fallbacks = {}
  for (const [k, spec] of Object.entries(data.fallback)) {
    const kind = k === 'hotel' ? 'hotel' : k === 'airline' ? 'airline' : 'other'
    fallbacks[k] = { name: '', kind, alliance: null, bg: spec.bg, fg: spec.fg, motif: spec.motif, lo: body(kind, spec, true), hi: body(kind, spec, false) }
  }
  const ts =
    `// Generated by scripts/art/programme-marks.mjs from marks.data.json. Do not edit by hand.\n` +
    `export type MarkKind = 'airline' | 'hotel' | 'other'\n` +
    `export interface MarkSpec { name: string; kind: MarkKind; alliance: string | null; bg: string; fg: string; motif: string; lo: string; hi: string }\n` +
    `export const OUTLINES: Record<MarkKind, string> = ${JSON.stringify(OUTLINE)}\n` +
    `export const MARKS: Record<string, MarkSpec> = ${JSON.stringify(marks)}\n` +
    `export const FALLBACK_MARKS: Record<'airline' | 'hotel' | 'other', MarkSpec> = ${JSON.stringify(fallbacks)}\n`
  const svgs = {}
  for (const [slug, m] of Object.entries({ ...marks, ...Object.fromEntries(Object.entries(fallbacks).map(([k, v]) => [`_fallback-${k}`, v])) })) {
    svgs[slug] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">${m.hi.replaceAll('__ID__', 'm')}</svg>\n`
  }
  return { ts, svgs }
}

const { ts, svgs } = build()
if (process.argv.includes('--check')) {
  let stale = !existsSync(OUT_TS) || readFileSync(OUT_TS, 'utf8') !== ts
  for (const [slug, svg] of Object.entries(svgs)) {
    const file = path.join(OUT_SVG, `${slug}.svg`)
    if (!existsSync(file) || readFileSync(file, 'utf8') !== svg) stale = true
  }
  if (stale) {
    console.error('Programme emblems are out of date: run node scripts/art/programme-marks.mjs')
    process.exit(1)
  }
  console.log('Programme emblems are up to date.')
} else {
  writeFileSync(OUT_TS, ts)
  mkdirSync(OUT_SVG, { recursive: true })
  for (const [slug, svg] of Object.entries(svgs)) writeFileSync(path.join(OUT_SVG, `${slug}.svg`), svg)
  console.log(`Wrote ${Object.keys(svgs).length} emblems.`)
}
