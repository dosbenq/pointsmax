#!/usr/bin/env node
// Generates PointsMax's own stylised card illustrations from src/components/guide/cardArt.json.
//
//   node scripts/card-art/generate.mjs            write public/card-art/<slug>.svg for every card in the spec
//   node scripts/card-art/generate.mjs --check    exit 1 if any file is missing or out of date
//
// Every card shares one template: ISO proportions (85.6 x 53.98 mm, drawn at 856 x 540),
// the same corner radius, a generic chip, a material (metal, matte, gloss, gold) and one
// abstract motif. There is no text in the file: CardArt.tsx sets the bank and card name in
// the site's own type on top, so the name always matches the page fonts. These are
// illustrations that evoke a card's colour and finish. They never include bank, network or
// airline logos, marks or real card artwork.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SPEC = path.join(ROOT, 'src', 'components', 'guide', 'cardArt.json')
const OUT = path.join(ROOT, 'public', 'card-art')

const W = 856
const H = 540
const R = 36 // corner radius; CardArt's CSS uses the same 4.2% / 6.67%

const n = (v) => Number(v.toFixed(1)) // compact numbers

/** Small deterministic random generator, seeded by slug, so a card always draws the same. */
function rng(seed) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

// ---- Motifs: abstract line work on the right of the card, in the card's accent colour ----

const MOTIFS = {
  /** A fine diamond lattice that fades in towards the right edge. */
  lattice() {
    let d = ''
    for (let x = 300; x < W + H; x += 30) d += `M${x} 0L${x - H} ${H}M${x - H} 0L${x} ${H}`
    return { defs: fadeMask(360, W), body: `<path d="${d}" stroke="var(--a)" stroke-opacity=".42" stroke-width="1.2" mask="url(#m)"/>` }
  },
  /** Concentric rings from the lower right corner. */
  rings() {
    let d = ''
    for (let r = 70; r < 640; r += 24) d += `M${W + 40 - r} ${H + 30}a${r} ${r} 0 0 1 ${r * 2} 0`
    return { body: `<path d="${d}" stroke="var(--a)" stroke-opacity=".2" stroke-width="1.3"/>` }
  },
  /** Guilloche: a stack of phase-shifted waves, drawn with smooth quadratic curves. */
  waves(rand) {
    let d = ''
    const lines = 15
    const period = 150 + Math.round(rand() * 40)
    for (let i = 0; i < lines; i++) {
      const y = 150 + i * 17
      const amp = 26 + 10 * Math.sin(i / 2.2)
      const x0 = -((i * 23) % period)
      d += `M${x0} ${y}q${period / 4} ${n(-amp * 2)} ${period / 2} 0`
      for (let x = x0 + period / 2; x < W; x += period / 2) d += 't' + `${period / 2} 0`
    }
    return { defs: fadeMask(250, W), body: `<path d="${d}" stroke="var(--a)" stroke-opacity=".26" stroke-width="1.1" mask="url(#m)"/>` }
  },
  /** Topographic contours around a point on the right. */
  contour(rand) {
    const cx = 640 + rand() * 60
    const cy = 210 + rand() * 50
    const p1 = rand() * 6
    const p2 = rand() * 6
    let d = ''
    for (let k = 1; k <= 11; k++) {
      const r = k * 34
      const pts = []
      for (let i = 0; i < 30; i++) {
        const t = (i / 30) * Math.PI * 2
        const rr = r * (1 + 0.09 * Math.sin(3 * t + p1 + k * 0.25) + 0.05 * Math.sin(5 * t + p2))
        pts.push(`${Math.round(cx + rr * Math.cos(t))} ${Math.round(cy + rr * 0.78 * Math.sin(t))}`)
      }
      d += `M${pts.join('L')}Z`
    }
    return { body: `<path d="${d}" stroke="var(--a)" stroke-opacity=".24" stroke-width="1.2" stroke-linejoin="round"/>` }
  },
  /** Broad overlapping arcs: a quiet crescent. */
  arc() {
    return {
      body:
        `<circle cx="900" cy="590" r="470" fill="var(--a)" fill-opacity=".07"/>` +
        `<circle cx="980" cy="660" r="430" fill="var(--a)" fill-opacity=".06"/>` +
        `<path d="M410 ${H}A520 520 0 0 1 ${W} 70M470 ${H}A470 470 0 0 1 ${W} 130" stroke="var(--a)" stroke-opacity=".34" stroke-width="1.3"/>`,
    }
  },
  /** Vertical pinstripes that fade in towards the right. */
  pinstripe() {
    let d = ''
    for (let x = 400; x <= W; x += 9) d += `M${x} 0V${H}`
    return { defs: fadeMask(400, W), body: `<path d="${d}" stroke="var(--a)" stroke-opacity=".3" stroke-width="1" mask="url(#m)"/>` }
  },
  /** Cut-stone facets, like a stepped emerald cut seen from above. */
  facet() {
    const polys = [
      ['520,0 856,0 856,170 700,250', 0.09],
      ['520,0 700,250 600,540 430,540', 0.05],
      ['700,250 856,170 856,540 600,540', 0.12],
      ['700,250 760,330 680,540 600,540', 0.06],
    ]
    return {
      body:
        polys.map(([p, o]) => `<polygon points="${p}" fill="var(--a)" fill-opacity="${o}"/>`).join('') +
        `<path d="M520 0L700 250L856 170M700 250L600 540" stroke="var(--a)" stroke-opacity=".3" stroke-width="1.2"/>`,
    }
  },
  /** A low sun on a horizon with its reflection. */
  horizon() {
    let d = ''
    for (let i = 0; i < 7; i++) {
      const y = 372 + i * (10 + i * 4)
      const half = 120 - i * 12
      d += `M${690 - half} ${y}H${690 + half}`
    }
    return {
      body:
        `<path d="M598 350a92 92 0 0 1 184 0Z" fill="var(--a)" fill-opacity=".62"/>` +
        `<path d="M380 350H${W}" stroke="var(--a)" stroke-opacity=".55" stroke-width="1.4"/>` +
        `<path d="${d}" stroke="var(--a)" stroke-opacity=".32" stroke-width="3" stroke-linecap="round"/>`,
    }
  },
  /** A dotted flight path over the faint lines of a globe. */
  flight(rand) {
    const lift = 60 + rand() * 50
    let globe = ''
    for (const rx of [70, 140, 200]) globe += `M690 70a${rx} 200 0 0 0 0 400a${rx} 200 0 0 0 0 -400`
    for (const y of [170, 270, 370]) {
      const half = Math.sqrt(1 - ((y - 270) / 200) ** 2) * 200
      globe += `M${n(690 - half)} ${y}H${n(690 + half)}`
    }
    return {
      body:
        `<circle cx="690" cy="270" r="200" stroke="var(--a)" stroke-opacity=".16" stroke-width="1.2"/>` +
        `<path d="${globe}" stroke="var(--a)" stroke-opacity=".12" stroke-width="1.1"/>` +
        `<path d="M430 420Q${n(600 - lift)} ${n(80 - lift / 2)} 800 150" stroke="var(--a)" stroke-opacity=".7" stroke-width="3.2" stroke-linecap="round" stroke-dasharray=".1 13"/>` +
        `<circle cx="430" cy="420" r="6" fill="var(--a)" fill-opacity=".8"/><circle cx="800" cy="150" r="9" stroke="var(--a)" stroke-opacity=".8" stroke-width="2.4"/>`,
    }
  },
  /** Rays from the lower right corner. */
  sunburst() {
    let d = ''
    const ox = W + 30
    const oy = H + 40
    for (let i = 0; i <= 44; i++) {
      const t = Math.PI + (i / 44) * (Math.PI / 2)
      d += `M${n(ox + 120 * Math.cos(t))} ${n(oy + 120 * Math.sin(t))}L${n(ox + 760 * Math.cos(t))} ${n(oy + 760 * Math.sin(t))}`
    }
    return { defs: fadeMask(300, W), body: `<path d="${d}" stroke="var(--a)" stroke-opacity=".3" stroke-width="1.3" mask="url(#m)"/>` }
  },
  /** A fine woven cross-hatch over the whole card. */
  weave() {
    return {
      defs: `<pattern id="w" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 3H6M6 9H12M3 6V12M9 0V6" stroke="var(--a)" stroke-opacity=".22" stroke-width="1"/></pattern>`,
      body: `<rect width="${W}" height="${H}" fill="url(#w)"/>`,
    }
  },
}

function fadeMask(from, to) {
  return (
    `<linearGradient id="f" x1="${from}" x2="${to}" gradientUnits="userSpaceOnUse"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>` +
    `<mask id="m"><rect width="${W}" height="${H}" fill="url(#f)"/></mask>`
  )
}

// ---- Materials: the surface under the motif ----

function material(kind) {
  if (kind === 'matte') {
    // Soft-touch finish: grain, no specular band.
    return {
      defs: `<filter id="g" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .09 0"/></filter>`,
      under: `<rect width="${W}" height="${H}" filter="url(#g)"/>`,
      over: '',
    }
  }
  const brushed = `<pattern id="t" width="6" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5H6" stroke="#fff" stroke-opacity=".045"/><path d="M0 2H6" stroke="#000" stroke-opacity=".05"/></pattern>`
  const band = (o) =>
    `<linearGradient id="s" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse"><stop offset=".22" stop-color="#fff" stop-opacity="0"/><stop offset=".42" stop-color="#fff" stop-opacity="${o}"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/></linearGradient>`
  if (kind === 'metal' || kind === 'gold') {
    return {
      defs: brushed + band(kind === 'gold' ? 0.3 : 0.14),
      under: `<rect width="${W}" height="${H}" fill="url(#t)"/>`,
      over: `<rect width="${W}" height="${H}" fill="url(#s)"/>`,
    }
  }
  // gloss: a smooth printed card with a soft light from the top left.
  return {
    defs: `<radialGradient id="s" cx="160" cy="-40" r="620" gradientUnits="userSpaceOnUse"><stop stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    under: '',
    over: `<rect width="${W}" height="${H}" fill="url(#s)"/>`,
  }
}

/** A generic contact chip: no logo, no network mark. */
function chip(ink) {
  // Light cards (gold, platinum) get a pale chip so it still reads against them.
  const silver = ink === 'dark'
  const [a, b, c] = silver ? ['#F4F1EA', '#BDB8AE', '#E6E2DA'] : ['#EFD9A2', '#B8914C', '#E2C687']
  return (
    `<linearGradient id="c" x1="64" y1="190" x2="152" y2="256" gradientUnits="userSpaceOnUse"><stop stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>` +
    `|<rect x="64" y="190" width="88" height="66" rx="11" fill="url(#c)"/>` +
    `<path d="M64 212H92V234H64M152 212H124V234H152M92 190V256M124 190V256M92 223H124" stroke="#5A4520" stroke-opacity=".38" stroke-width="1.6" fill="none"/>`
  )
}

export function renderCard(slug, card) {
  const rand = rng(slug)
  const [c0, c1, c2] = card.colors
  const m = material(card.material)
  const motif = MOTIFS[card.motif]
  if (!motif) throw new Error(`${slug}: unknown motif "${card.motif}"`)
  const mo = motif(rand)
  const [chipDefs, chipBody] = chip(card.ink).split('|')
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" fill="none">` +
    `<defs>` +
    `<clipPath id="k"><rect width="${W}" height="${H}" rx="${R}"/></clipPath>` +
    `<linearGradient id="b" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse"><stop stop-color="${c0}"/><stop offset=".55" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>` +
    m.defs +
    (mo.defs ?? '') +
    chipDefs +
    `</defs>` +
    `<g clip-path="url(#k)">` +
    `<rect width="${W}" height="${H}" fill="url(#b)"/>` +
    m.under +
    mo.body +
    m.over +
    chipBody +
    // A thin bevel: light catching the card's edge.
    `<rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="${R - 1.5}" stroke="#fff" stroke-opacity="${card.ink === 'dark' ? 0.45 : 0.16}" stroke-width="3"/>` +
    `</g></svg>\n`
  // Motifs are written against an accent placeholder; fill in the card's own colour.
  return svg.replaceAll('var(--a)', card.accent)
}

function main() {
  const spec = JSON.parse(readFileSync(SPEC, 'utf8'))
  const check = process.argv.includes('--check')
  mkdirSync(OUT, { recursive: true })
  let stale = 0
  let total = 0
  for (const [slug, card] of Object.entries(spec.cards)) {
    const svg = renderCard(slug, card)
    const file = path.join(OUT, `${slug}.svg`)
    total += svg.length
    if (check) {
      let current = ''
      try {
        current = readFileSync(file, 'utf8')
      } catch {}
      if (current !== svg) {
        stale++
        console.error(`out of date: public/card-art/${slug}.svg`)
      }
    } else {
      writeFileSync(file, svg)
    }
  }
  const count = Object.keys(spec.cards).length
  console.log(`${check ? 'checked' : 'wrote'} ${count} cards, ${(total / 1024).toFixed(1)} KB in all, ${(total / count / 1024).toFixed(1)} KB average`)
  if (stale) process.exit(1)
}

main()
