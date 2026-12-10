#!/usr/bin/env node
// Grades the site's photographs towards the dusk palette and writes cinematic crops.
//
//   node scripts/art/photos.mjs     write public/art/photos/*.webp and manifest.json
//
// Sources are the first eleven photos in public/images/guide/credits.json (Unsplash Licence; see
// that file for sources). For each: a dusk-graded 16:9 and 21:9 wide crop, a 9:16 phone crop, a
// Night duotone (night to amber), a Paper duotone (terracotta to paper) and a tiny blurred
// placeholder inlined in the manifest. Crops use sharp's attention strategy to keep the subject.
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(path.join(ROOT, 'package.json'))
const sharp = require('sharp')
const SRC = path.join(ROOT, 'public/images/guide')
const OUT = path.join(ROOT, 'public/art/photos')

const credits = JSON.parse(readFileSync(path.join(SRC, 'credits.json'), 'utf8'))
const PHOTOS = credits.photos.slice(0, 11).map((p) => p.file.replace(/\.webp$/, ''))

/** Intended use per photo, for the manifest. */
const USE = {
  'golden-clouds': 'Behind the hero instrument on phones; quiet sky texture.',
  'window-sunset': 'Wallet and share page header; the feeling of a trip about to start.',
  'wing-above-clouds': 'Programme pages (airlines) hero band.',
  'gate-at-dusk': 'Home section break between Night and Paper; changes page.',
  'traveller-silhouette': 'Guides index; tall crop on phones.',
  'card-and-laptop': 'How we check page; small, duotone only.',
  'airport-lounge': 'Card pages section break.',
  'dubai-skyline': 'Programme pages for Gulf carriers; reach-a-target hero.',
  'singapore-marina': 'Programme pages for Asian carriers.',
  'maldives-villas': 'Hotel programme pages; goals in the wallet.',
  'hotel-room': 'Hotel programme pages; duotone behind hotel lists.',
  'abu-dhabi-mosque': 'Guides about Gulf carriers.',
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))

/** Dusk grade: lift warmth in the highlights, cool aubergine in the shadows, soft vignette. */
async function grade(input, w, h) {
  const overlay = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1C1B33" stop-opacity=".55"/><stop offset=".45" stop-color="#3B2238" stop-opacity=".18"/><stop offset=".8" stop-color="#A13F1D" stop-opacity=".22"/><stop offset="1" stop-color="#14110E" stop-opacity=".6"/></linearGradient>` +
      `<radialGradient id="v" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#0A0806" stop-opacity=".55"/></radialGradient>` +
      `<radialGradient id="a" cx=".7" cy=".75" r=".6"><stop stop-color="#E9B872" stop-opacity=".35"/><stop offset="1" stop-color="#E9B872" stop-opacity="0"/></radialGradient></defs>` +
      `<rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#a)"/><rect width="100%" height="100%" fill="url(#v)"/></svg>`,
  )
  const base = await sharp(input)
    .resize(w, h, { fit: 'cover', position: sharp.strategy.attention })
    .modulate({ brightness: 0.94, saturation: 0.82 })
    .recomb([
      [1.06, 0.04, 0],
      [0.01, 0.97, 0.02],
      [0, 0.06, 0.86],
    ])
    .toBuffer()
  return sharp(base).composite([{ input: overlay, blend: 'soft-light' }, { input: overlay, blend: 'multiply' }])
}

async function duotone(input, w, h, dark, light, deep = false) {
  const [d, l] = [hex(dark), hex(light)]
  // Night duotones sit mostly in shadow: push the tones down before mapping.
  if (deep) input = await sharp(input).modulate({ brightness: 0.72 }).linear(1.25, -38).toBuffer()
  return sharp(input)
    .resize(w, h, { fit: 'cover', position: sharp.strategy.attention })
    .recomb([
      [0.3, 0.59, 0.11],
      [0.3, 0.59, 0.11],
      [0.3, 0.59, 0.11],
    ])
    .linear(
      l.map((v, i) => (v - d[i]) / 255),
      d,
    )
}

const VARIANTS = [
  { key: 'wide', w: 1600, h: 900, make: (f) => grade(f, 1600, 900), use: '16:9 dusk-graded, full-bleed bands and section breaks' },
  { key: 'ultra', w: 1600, h: 686, make: (f) => grade(f, 1600, 686), use: '21:9 dusk-graded, cinematic strip behind headings' },
  { key: 'tall', w: 720, h: 1280, make: (f) => grade(f, 720, 1280), use: '9:16 dusk-graded, phone heroes' },
  { key: 'duo-night', w: 1280, h: 720, make: (f) => duotone(f, 1280, 720, '#14110E', '#E9B872', true), use: 'Night duotone (night to amber), behind text on the Night surface' },
  { key: 'duo-paper', w: 1280, h: 720, make: (f) => duotone(f, 1280, 720, '#A13F1D', '#F7F2EA'), use: 'Paper duotone (terracotta to paper), editorial plates on Paper' },
]

mkdirSync(OUT, { recursive: true })
const manifest = { _about: 'Graded derivatives of public/images/guide photos (Unsplash Licence, see credits.json). Generated by scripts/art/photos.mjs.', variants: {}, photos: {} }
for (const v of VARIANTS) manifest.variants[v.key] = { width: v.w, height: v.h, use: v.use }
let total = 0
for (const name of PHOTOS) {
  const file = path.join(SRC, `${name}.webp`)
  const entry = { source: `/images/guide/${name}.webp`, use: USE[name] ?? '', files: {}, placeholder: '' }
  for (const v of VARIANTS) {
    const out = path.join(OUT, `${name}-${v.key}.webp`)
    const img = await v.make(file)
    await img.webp({ quality: v.key.startsWith('duo') ? 62 : 68, effort: 6, smartSubsample: true }).toFile(out)
    const bytes = statSync(out).size
    total += bytes
    entry.files[v.key] = { src: `/art/photos/${name}-${v.key}.webp`, bytes }
  }
  const lq = await (await grade(file, 32, 18)).blur(1.2).webp({ quality: 40 }).toBuffer()
  entry.placeholder = `data:image/webp;base64,${lq.toString('base64')}`
  manifest.photos[name] = entry
  console.log(name)
}
writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
// The same manifest beside the component, so pages can import it without a fetch.
writeFileSync(path.join(ROOT, 'src/components/guide/art/photos/manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(`total ${(total / 1024).toFixed(0)} KB`)
