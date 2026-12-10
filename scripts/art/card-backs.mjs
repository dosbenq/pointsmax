#!/usr/bin/env node
// Generates the back of every PointsMax card illustration, from the same spec as the fronts.
//
//   node scripts/art/card-backs.mjs           write public/art/card-backs/<slug>.svg and _generic.svg
//   node scripts/art/card-backs.mjs --check   exit 1 if any file is missing or out of date
//
// The back mirrors the front's colours and finish and carries only generic, wordless parts: a
// hatched signature strip with an empty panel beside it, an abstract iridescent hologram, the
// embossed outline of the chip seen from behind, and grey bars where fine print would be. No
// bank, network or airline marks, no numbers, no text.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SPEC = path.join(ROOT, 'src/components/guide/cardArt.json')
const OUT = path.join(ROOT, 'public/art/card-backs')
const W = 856
const H = 540
const R = 36

function rng(seed) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

function back(slug, card) {
  const r = rng(slug + ':back')
  const [c0, c1, c2] = card.colors
  const light = card.ink === 'dark'
  const fine = light ? '#3a3026' : '#ffffff'
  const metal = card.material === 'metal' || card.material === 'gold'
  // Fine print: rows of rounded bars of varied length, clearly not text.
  let bars = ''
  for (let row = 0; row < 4; row++) {
    let x = 64
    const y = 352 + row * 22
    while (x < 520) {
      const w = 20 + Math.round(r() * 70)
      if (x + w > 560) break
      bars += `M${x} ${y}h${w}`
      x += w + 9
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" fill="none"><defs>` +
    `<clipPath id="k"><rect width="${W}" height="${H}" rx="${R}"/></clipPath>` +
    `<linearGradient id="b" x1="${W}" y1="0" x2="0" y2="${H}" gradientUnits="userSpaceOnUse"><stop stop-color="${c0}"/><stop offset=".55" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>` +
    `<pattern id="h" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V7" stroke="${card.accent}" stroke-opacity=".35" stroke-width="1.4"/></pattern>` +
    `<linearGradient id="o" x1="660" y1="372" x2="792" y2="468" gradientUnits="userSpaceOnUse"><stop stop-color="#C9E4F2"/><stop offset=".25" stop-color="#E9D2F0"/><stop offset=".5" stop-color="#F6E7C1"/><stop offset=".75" stop-color="#C8EBDD"/><stop offset="1" stop-color="#D7D2F4"/></linearGradient>` +
    `<radialGradient id="s" cx="${W - 160}" cy="-40" r="640" gradientUnits="userSpaceOnUse"><stop stop-color="#fff" stop-opacity="${metal ? 0.16 : 0.12}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    (metal ? `<pattern id="t" width="6" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5H6" stroke="#fff" stroke-opacity=".045"/><path d="M0 2H6" stroke="#000" stroke-opacity=".05"/></pattern>` : '') +
    `</defs><g clip-path="url(#k)">` +
    `<rect width="${W}" height="${H}" fill="url(#b)"/>` +
    (metal ? `<rect width="${W}" height="${H}" fill="url(#t)"/>` : '') +
    // Signature strip and the empty panel beside it.
    `<rect x="64" y="150" width="500" height="64" rx="6" fill="#F3EEE4"/><rect x="64" y="150" width="500" height="64" rx="6" fill="url(#h)"/>` +
    `<rect x="580" y="150" width="96" height="64" rx="6" fill="#FBF8F2" stroke="${fine}" stroke-opacity=".18"/>` +
    // The chip, embossed from behind.
    `<rect x="704" y="190" width="88" height="66" rx="11" stroke="${fine}" stroke-opacity=".14" stroke-width="2"/>` +
    `<path d="M704 212H732V234H704M792 212H764V234H792M732 190V256M764 190V256" stroke="${fine}" stroke-opacity=".08" stroke-width="1.6"/>` +
    // Abstract hologram: iridescent tile with concentric ellipses.
    `<rect x="660" y="372" width="132" height="96" rx="10" fill="url(#o)" opacity=".85"/>` +
    `<path d="M726 384c32 0 54 16 54 36s-22 36-54 36-54-16-54-36 22-36 54-36ZM726 398c20 0 34 10 34 22s-14 22-34 22-34-10-34-22 14-22 34-22ZM726 410c9 0 15 4 15 10s-6 10-15 10-15-4-15-10 6-10 15-10Z" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/>` +
    // Fine print bars.
    `<path d="${bars}" stroke="${fine}" stroke-opacity=".16" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M64 60H${W - 64}" stroke="${fine}" stroke-opacity=".1" stroke-width="1.5"/>` +
    `<rect width="${W}" height="${H}" fill="url(#s)"/>` +
    `<rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="${R - 1.5}" stroke="#fff" stroke-opacity="${light ? 0.45 : 0.16}" stroke-width="3"/>` +
    `</g></svg>\n`
  )
}

const spec = JSON.parse(readFileSync(SPEC, 'utf8'))
const files = { _generic: back('_generic', { colors: ['#4A3E33', '#2A231D', '#15110E'], accent: '#D9B77A', ink: 'light', material: 'matte' }) }
for (const [slug, card] of Object.entries(spec.cards)) files[slug] = back(slug, card)

if (process.argv.includes('--check')) {
  const stale = Object.entries(files).filter(([s, svg]) => {
    const f = path.join(OUT, `${s}.svg`)
    return !existsSync(f) || readFileSync(f, 'utf8') !== svg
  })
  if (stale.length) {
    console.error(`Card backs out of date (${stale.length}): run node scripts/art/card-backs.mjs`)
    process.exit(1)
  }
  console.log('Card backs are up to date.')
} else {
  mkdirSync(OUT, { recursive: true })
  let total = 0
  for (const [s, svg] of Object.entries(files)) {
    writeFileSync(path.join(OUT, `${s}.svg`), svg)
    total += svg.length
  }
  console.log(`Wrote ${Object.keys(files).length} card backs, ${(total / 1024).toFixed(1)} KB in all.`)
}
