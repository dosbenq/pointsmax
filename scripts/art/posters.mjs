#!/usr/bin/env node
// Captures the art posters (Open Graph images and static fallbacks) from a page that renders
// the art Gallery: every element with a data-poster attribute, at its true size.
//
//   node scripts/art/posters.mjs http://localhost:3000/kit
//
// Writes the Open Graph posters the site uses, as JPEG (what every link preview reads):
// public/art/wallet/poster-<material>.jpg and public/art/sky/dusk-og-1200x630.jpg. Other
// data-poster elements in the Gallery are skipped. Needs Playwright, which is not a
// project dependency: it is loaded from the environment (NODE_PATH or a global install).
import { mkdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(path.join(ROOT, 'package.json'))
const sharp = require('sharp')
let playwright
for (const p of ['playwright', '/opt/node-tools/node_modules/playwright']) {
  try {
    playwright = require(p)
    break
  } catch {}
}
if (!playwright) {
  console.error('Playwright is not available. Install it globally or set NODE_PATH.')
  process.exit(1)
}

const url = process.argv[2]
if (!url) {
  console.error('Usage: node scripts/art/posters.mjs <url of a page rendering the art Gallery>')
  process.exit(1)
}

const browser = await playwright.chromium.launch()
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, reducedMotion: 'reduce' })
await page.goto(url, { waitUntil: 'networkidle' })
const names = (await page.$$eval('[data-poster]', (els) => els.map((e) => e.getAttribute('data-poster'))))
  .filter((name) => name.startsWith('wallet-') || name.includes('og'))
for (const name of names) {
  const el = await page.$(`[data-poster="${name}"]`)
  await el.scrollIntoViewIfNeeded()
  await page.waitForTimeout(600)
  const png = await el.screenshot({ type: 'png' })
  const dir = path.join(ROOT, 'public/art', name.startsWith('wallet-') ? 'wallet' : 'sky')
  mkdirSync(dir, { recursive: true })
  const base = name.startsWith('wallet-') ? `poster-${name.slice(7)}` : name
  await sharp(png).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(dir, `${base}.jpg`))
  console.log(`${base}.jpg ${statSync(path.join(dir, `${base}.jpg`)).size} B`)
}
await browser.close()
