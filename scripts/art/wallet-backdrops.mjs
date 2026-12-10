#!/usr/bin/env node
// Bakes one backdrop per wallet material: the surface the wallet sits on, with its light.
//
//   node scripts/art/wallet-backdrops.mjs    write public/art/wallet/bg-<material>.webp
//
// Run scripts/art/wallet-textures.mjs first (the backdrops reuse its texture tiles). Like a
// photograph, each backdrop carries all the lighting: a pool of warm light from the upper left
// falling off to the edges and the bottom. CSS only adds objects, lips and shadows on top.
import { statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(path.join(ROOT, 'package.json'))
const sharp = require('sharp')
const DIR = path.join(ROOT, 'public/art/wallet')
const W = 1600
const H = 1000
const tex = (n) => path.join(DIR, `tex-${n}.webp`)

/** Light: a soft pool from the upper left, a gentle falloff, and darker corners. */
const light = (pool, poolOpacity, corner, cornerOpacity, extra = '') =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>` +
      `<radialGradient id="p" cx="${W * 0.3}" cy="${-H * 0.12}" r="${W * 0.78}" gradientUnits="userSpaceOnUse"><stop stop-color="${pool}" stop-opacity="${poolOpacity}"/><stop offset=".55" stop-color="${pool}" stop-opacity="${poolOpacity * 0.35}"/><stop offset="1" stop-color="${pool}" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="v" cx="${W * 0.4}" cy="${H * 0.3}" r="${W * 0.82}" gradientUnits="userSpaceOnUse"><stop offset=".45" stop-color="${corner}" stop-opacity="0"/><stop offset="1" stop-color="${corner}" stop-opacity="${cornerOpacity}"/></radialGradient>` +
      `</defs>${extra}<rect width="${W}" height="${H}" fill="url(#p)"/><rect width="${W}" height="${H}" fill="url(#v)"/></svg>`,
  )

async function tile(file, size) {
  return sharp(file).resize(size, size).toBuffer()
}

async function cover(file) {
  return sharp(file).resize(W, H, { fit: 'cover' }).toBuffer()
}

const BACKDROPS = {
  // A dark oak desk under a warm lamp.
  'tan-leather': async () => ({
    base: '#6a4931',
    layers: [
      { input: await tile(tex('walnut'), 512), tile: true, blend: 'multiply' },
      { input: light('#ffcf96', 0.55, '#140a04', 0.75), blend: 'over' },
    ],
  }),
  // Warm limestone in soft daylight.
  'black-saffiano': async () => ({
    base: '#d9cdbb',
    layers: [
      { input: await cover(tex('plaster')), blend: 'multiply' },
      { input: light('#fffaf0', 0.55, '#3c2c1e', 0.42), blend: 'over' },
    ],
  }),
  // A linen-covered desk.
  'walnut-tray': async () => ({
    base: '#e8dfcf',
    layers: [
      { input: await cover(tex('plaster')), blend: 'multiply' },
      {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><pattern id="l" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 .5H4M.5 0V4" stroke="#6b5a44" stroke-opacity=".09"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#l)"/></svg>`,
        ),
        blend: 'multiply',
      },
      { input: light('#fffaf0', 0.5, '#3c2c1e', 0.38), blend: 'over' },
    ],
  }),
  // A white marble wall in window light (two soft diagonal bands).
  'marble-stand': async () => ({
    base: '#f2eee8',
    layers: [
      { input: await sharp(tex('marble')).resize(W, H, { fit: 'cover' }).linear(0.6, 102).toBuffer(), blend: 'multiply' },
      {
        input: light(
          '#ffffff',
          0.4,
          '#4a4036',
          0.32,
          `<defs><linearGradient id="w" x1="0" y1="0" x2="${W}" y2="${H * 0.6}" gradientUnits="userSpaceOnUse"><stop offset=".16" stop-color="#fff" stop-opacity="0"/><stop offset=".24" stop-color="#fff" stop-opacity=".38"/><stop offset=".32" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".46" stop-color="#fff" stop-opacity=".26"/><stop offset=".53" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#w)"/>`,
        ),
        blend: 'over',
      },
    ],
  }),
  // A dark room at dusk: amber from the upper left, terracotta ember, aubergine in the far corner.
  'aubergine-travel': async () => ({
    base: '#1b1512',
    layers: [
      { input: await cover(tex('plaster')), blend: 'soft-light' },
      {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>` +
            `<radialGradient id="a" cx="${W * 0.12}" cy="0" r="${W * 0.6}" gradientUnits="userSpaceOnUse"><stop stop-color="#e9b872" stop-opacity=".42"/><stop offset=".5" stop-color="#a13f1d" stop-opacity=".22"/><stop offset="1" stop-color="#a13f1d" stop-opacity="0"/></radialGradient>` +
            `<radialGradient id="b" cx="${W}" cy="${H}" r="${W * 0.7}" gradientUnits="userSpaceOnUse"><stop stop-color="#3b2238" stop-opacity=".6"/><stop offset="1" stop-color="#3b2238" stop-opacity="0"/></radialGradient>` +
            `</defs><rect width="${W}" height="${H}" fill="url(#a)"/><rect width="${W}" height="${H}" fill="url(#b)"/></svg>`,
        ),
        blend: 'screen',
      },
      { input: light('#ffd9a0', 0.12, '#050304', 0.6), blend: 'over' },
    ],
  }),
}

let total = 0
for (const [id, make] of Object.entries(BACKDROPS)) {
  const { base, layers } = await make()
  const file = path.join(DIR, `bg-${id}.webp`)
  const flat = await sharp({ create: { width: W, height: H, channels: 3, background: base } })
    .composite(layers)
    .png()
    .toBuffer()
  await sharp(flat).webp({ quality: 64, effort: 6, smartSubsample: true }).toFile(file)
  const bytes = statSync(file).size
  total += bytes
  console.log(`bg-${id}.webp ${bytes} B`)
}
console.log(`total ${total} B`)
