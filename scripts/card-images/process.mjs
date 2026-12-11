#!/usr/bin/env node
// Turns the original card images (kept outside the repo) into the site's card faces.
//
//   node scripts/card-images/process.mjs <originals-dir> [--only slug,slug]
//
// <originals-dir> holds one folder per card slug: the bank's untouched image(s) and a
// source.txt ("page:", "image:", "fetched:" lines). scripts/card-images/recipe.json says,
// per slug, which file to use and how: kind, crop, mask, rotate, portrait, notes. For
// redrawn cards the recipe names an SVG file (kept in scripts/card-images/redraw/).
//
// Writes:
//   public/cards/<slug>.webp            the processed front face (960 px wide, or 605 px if portrait)
//   src/data/guide/card-images.json     what the site needs: { slug: { src, w, h, portrait } }
//   research/card-images.json           provenance (never shipped): page, image, date, kind, notes
//
// Steps per card: rotate (if the recipe says), crop (explicit box, else trim the flat or
// transparent border), resize (never upscale past the source), round the corners when the
// source had a flat background (radius 3.7% of the width), encode WebP at quality 85 and
// lower it a little if the file would pass 80 KB.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT_DIR = path.join(ROOT, 'public', 'cards')
const SITE_JSON = path.join(ROOT, 'src', 'data', 'guide', 'card-images.json')
const RESEARCH_JSON = path.join(ROOT, 'research', 'card-images.json')

const LANDSCAPE_W = 960
const PORTRAIT_W = 605
const RADIUS = 0.037
const BUDGET = 80 * 1024

const args = process.argv.slice(2)
const dir = args.find((a) => !a.startsWith('--'))
if (!dir) {
  console.error('usage: node scripts/card-images/process.mjs <originals-dir> [--only slug,slug]')
  process.exit(2)
}
const onlyArg = args.find((a) => a.startsWith('--only'))
const only = onlyArg ? new Set((onlyArg.includes('=') ? onlyArg.split('=')[1] : args[args.indexOf(onlyArg) + 1]).split(',')) : null
const originals = path.resolve(dir)

const recipe = JSON.parse(readFileSync(path.join(HERE, 'recipe.json'), 'utf8'))

function readSource(slug) {
  const file = path.join(originals, slug, 'source.txt')
  if (!existsSync(file)) return {}
  const out = {}
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = /^(\w+):\s*(.*)$/.exec(line)
    if (m) out[m[1]] = m[2].trim()
  }
  return out
}

function roundedMask(w, h) {
  const r = Math.round(w * RADIUS)
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" ry="${r}" fill="#fff"/></svg>`)
}

async function load(slug, spec) {
  // Redrawn cards come from scripts/card-images/redraw/<slug>.svg (written by redraw/generate.mjs).
  const file = spec.redraw ? path.join(HERE, 'redraw', `${slug}.svg`) : path.join(originals, slug, spec.file)
  if (!existsSync(file)) throw new Error(`${slug}: ${spec.redraw ? file : `${spec.file} is not in ${originals}/${slug}`}`)
  if (file.endsWith('.svg')) return sharp(file, { density: 144 }).ensureAlpha() // 2x, then scaled down
  return sharp(file).ensureAlpha()
}

async function processCard(slug, spec) {
  const portrait = !!spec.portrait
  const targetW = portrait ? PORTRAIT_W : LANDSCAPE_W
  let img = await load(slug, spec)
  if (spec.rotate) img = sharp(await img.rotate(spec.rotate, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer())
  let buf = await img.png().toBuffer()

  if (Array.isArray(spec.crop)) {
    const [left, top, width, height] = spec.crop
    buf = await sharp(buf).extract({ left, top, width, height }).png().toBuffer()
  } else if (spec.crop === 'opaque') {
    // Bounding box of the fully opaque pixels: drops soft shadows and glows around a card.
    const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true })
    let x0 = info.width, y0 = info.height, x1 = -1, y1 = -1
    const need = Math.max(2, Math.round(info.width * 0.15)) // a row or column counts only if it has real card in it
    const rows = new Array(info.height).fill(0)
    const cols = new Array(info.width).fill(0)
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        if (data[(y * info.width + x) * 4 + 3] >= 250) { rows[y]++; cols[x]++ }
      }
    }
    for (let y = 0; y < info.height; y++) if (rows[y] >= need) { y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    for (let x = 0; x < info.width; x++) if (cols[x] >= need) { x0 = Math.min(x0, x); x1 = Math.max(x1, x) }
    buf = await sharp(buf).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toBuffer()
  } else if (spec.crop !== 'none' && !spec.redraw) {
    // Trim the transparent or flat-coloured border. Threshold is generous for JPEG noise.
    buf = await sharp(buf).trim({ threshold: spec.trim ?? 12 }).png().toBuffer()
  }
  if (Array.isArray(spec.inset)) {
    // Shave a few pixels off each edge (top, right, bottom, left) to lose a keyline or shadow.
    const m = await sharp(buf).metadata()
    const [t, r, b, l] = spec.inset
    buf = await sharp(buf).extract({ left: l, top: t, width: m.width - l - r, height: m.height - t - b }).png().toBuffer()
  }

  const meta = await sharp(buf).metadata()
  const w = spec.upscale ? targetW : Math.min(targetW, meta.width)
  let pipeline = sharp(buf).resize({ width: w, kernel: 'lanczos3' })
  let resized = await pipeline.png().toBuffer()
  const rm = await sharp(resized).metadata()

  if (spec.mask) {
    resized = await sharp(resized)
      .composite([{ input: roundedMask(rm.width, rm.height), blend: 'dest-in' }])
      .png()
      .toBuffer()
  }

  let quality = 85
  let out = await sharp(resized).webp({ quality, alphaQuality: 90, effort: 6 }).toBuffer()
  while (out.length > BUDGET && quality > 60) {
    quality -= 5
    out = await sharp(resized).webp({ quality, alphaQuality: 90, effort: 6 }).toBuffer()
  }
  const final = await sharp(out).metadata()
  writeFileSync(path.join(OUT_DIR, `${slug}.webp`), out)
  return { w: final.width, h: final.height, bytes: out.length, quality }
}

mkdirSync(OUT_DIR, { recursive: true })
const site = existsSync(SITE_JSON) ? JSON.parse(readFileSync(SITE_JSON, 'utf8')) : {}
const research = existsSync(RESEARCH_JSON) ? JSON.parse(readFileSync(RESEARCH_JSON, 'utf8')) : []
const researchBySlug = new Map(research.map((r) => [r.slug, r]))

let failed = 0
for (const [slug, spec] of Object.entries(recipe)) {
  if (only && !only.has(slug)) continue
  try {
    if (spec.kind === 'missing') {
      // No usable picture: the card keeps our illustration. Provenance still records why.
      delete site[slug]
      const src = readSource(slug)
      researchBySlug.set(slug, { slug, page_url: spec.page_url ?? src.page ?? null, image_url: null, fetched_on: spec.fetched_on ?? null, kind: 'missing', notes: spec.notes ?? '' })
      console.log(`${slug.padEnd(42)} missing`)
      continue
    }
    const { w, h, bytes, quality } = await processCard(slug, spec)
    site[slug] = { src: `/cards/${slug}.webp`, w, h, portrait: !!spec.portrait }
    const src = readSource(slug)
    researchBySlug.set(slug, {
      slug,
      page_url: spec.page_url ?? src.page ?? null,
      image_url: spec.image_url ?? src.image ?? null,
      fetched_on: spec.fetched_on ?? src.fetched ?? null,
      kind: spec.kind,
      notes: spec.notes ?? '',
    })
    console.log(`${slug.padEnd(42)} ${spec.kind.padEnd(15)} ${w}x${h} ${(bytes / 1024).toFixed(1)} KB q${quality}`)
  } catch (e) {
    failed++
    console.error(`${slug}: ${e.message}`)
  }
}

const sortedSite = Object.fromEntries(Object.entries(site).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(SITE_JSON, JSON.stringify(sortedSite, null, 2) + '\n')
const sortedResearch = [...researchBySlug.values()].sort((a, b) => a.slug.localeCompare(b.slug))
writeFileSync(RESEARCH_JSON, JSON.stringify(sortedResearch, null, 2) + '\n')
if (failed) process.exit(1)
