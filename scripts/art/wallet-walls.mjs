#!/usr/bin/env node
// Bakes the walls the wallet object stands against (one per material), light like the site:
//
//   node scripts/art/wallet-walls.mjs    write public/art/wallet/wall-<material>.webp
//
// Like a photograph, each wall carries all of its light: a soft pool from the upper left that
// falls off to the edges. CSS draws the ledges, rails and pockets and the cards' shadows on top
// (src/components/wallet/shelf.css). The textures (tex-*.webp) are tiles kept from the first
// wallet (scripts in git history at be4260d).
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(path.join(ROOT, 'package.json'))
const sharp = require('sharp')
const DIR = path.join(ROOT, 'public/art/wallet')
const W = 1600
const H = 1000

let seed = 11
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)

const light = (pool = '#fff', poolOpacity = 0.55, corner = '#5a5248', cornerOpacity = 0.14) =>
  `<radialGradient id="lp" cx="${W * 0.28}" cy="${-H * 0.2}" r="${W * 0.95}" gradientUnits="userSpaceOnUse"><stop stop-color="${pool}" stop-opacity="${poolOpacity}"/><stop offset=".65" stop-color="${pool}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="lc" cx="${W * 0.45}" cy="${H * 0.3}" r="${W * 0.85}" gradientUnits="userSpaceOnUse"><stop offset=".5" stop-color="${corner}" stop-opacity="0"/><stop offset="1" stop-color="${corner}" stop-opacity="${cornerOpacity}"/></radialGradient>`
const lit = '<rect width="100%" height="100%" fill="url(#lp)"/><rect width="100%" height="100%" fill="url(#lc)"/>'

/** A trowelled plaster wall: soft clouds and a fine grain. */
function plaster(base, grain, cloud, seedN, glow = [0.6, 0.2]) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
<filter id="cl" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.0028 0.004" numOctaves="4" seed="${seedN}"/><feColorMatrix type="matrix" values="0 0 0 0 ${cloud[0]}  0 0 0 0 ${cloud[1]}  0 0 0 0 ${cloud[2]}  1 0 0 0 -0.38"/></filter>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${seedN + 1}"/><feColorMatrix type="matrix" values="0 0 0 0 ${grain[0]}  0 0 0 0 ${grain[1]}  0 0 0 0 ${grain[2]}  0 0 0 0.09 0"/></filter>
${light('#fffdf6', glow[0], '#4f473c', glow[1])}</defs>
<rect width="100%" height="100%" fill="${base}"/><rect width="100%" height="100%" filter="url(#cl)" opacity=".55"/><rect width="100%" height="100%" filter="url(#gr)"/>${lit}</svg>`
}

/** Linen: a fine woven cross grain over a warm grey. */
function linen() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
<filter id="wx" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.012" numOctaves="2" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.31  0 0 0 0 0.26  0 0 0 0.16 0"/></filter>
<filter id="wy" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.9" numOctaves="2" seed="8"/><feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.31  0 0 0 0 0.26  0 0 0 0.14 0"/></filter>
<filter id="cl" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.003" numOctaves="3" seed="2"/><feColorMatrix type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.46  0 0 0 0 0.4  1 0 0 0 -0.45"/></filter>
${light('#fffaf0', 0.5, '#4a3c2c', 0.2)}</defs>
<rect width="100%" height="100%" fill="#e4ddd0"/><rect width="100%" height="100%" filter="url(#cl)" opacity=".5"/><rect width="100%" height="100%" filter="url(#wx)"/><rect width="100%" height="100%" filter="url(#wy)"/>${lit}</svg>`
}

/** White marble: long diagonal veins, warped by turbulence, each with a soft halo. */
function marble() {
  const veins = []
  for (let i = 0; i < 10; i++) {
    const x0 = -300 + rnd() * 2100
    const slope = 0.55 + rnd() * 0.35
    const pts = []
    for (let t = -0.1; t <= 1.1; t += 0.05) {
      const y = t * H
      pts.push([x0 - y * slope + (rnd() - 0.5) * 40, y])
    }
    const line = pts.map(([x, y]) => `${x.toFixed(0)},${y.toFixed(0)}`).join(' ')
    const major = i % 3 === 0
    veins.push(`<polyline points="${line}" fill="none" stroke="#9b958c" stroke-width="${major ? 22 : 12}" stroke-opacity="${major ? 0.1 : 0.06}"/>`)
    veins.push(`<polyline points="${line}" fill="none" stroke="#7d776e" stroke-width="${(major ? 2.2 : 1 + rnd()).toFixed(1)}" stroke-opacity="${(major ? 0.5 : 0.25 + rnd() * 0.2).toFixed(2)}"/>`)
    const side = pts.map(([x, y]) => `${(x + 16 + rnd() * 18).toFixed(0)},${y.toFixed(0)}`).join(' ')
    veins.push(`<polyline points="${side}" fill="none" stroke="#8a857d" stroke-width="0.8" stroke-opacity="0.16"/>`)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
<filter id="d" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.003 0.005" numOctaves="4" seed="5" result="n"/>
<feDisplacementMap in="SourceGraphic" in2="n" scale="190" xChannelSelector="R" yChannelSelector="G" result="d1"/>
<feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="9" result="n2"/>
<feDisplacementMap in="d1" in2="n2" scale="6" xChannelSelector="R" yChannelSelector="G" result="d2"/>
<feGaussianBlur in="d2" stdDeviation="0.8"/></filter>
<filter id="cl" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.0035 0.006" numOctaves="4" seed="21"/><feColorMatrix type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.53  0 0 0 0 0.5  0.9 0 0 0 -0.32"/></filter>
${light('#fff', 0.6, '#5a5248', 0.14)}</defs>
<rect width="100%" height="100%" fill="#f1efeb"/><rect width="100%" height="100%" filter="url(#cl)" opacity=".45"/><g filter="url(#d)">${veins.join('')}</g>${lit}</svg>`
}

const WALLS = {
  // Chalk plaster, the site's own canvas made into a wall.
  chalk: () => plaster('#e5e2d8', [0.3, 0.3, 0.27], [0.6, 0.58, 0.54], 31, [0.7, 0.22]),
  linen,
  marble,
}

for (const [name, make] of Object.entries(WALLS)) {
  const file = path.join(DIR, `wall-${name}.webp`)
  const info = await sharp(Buffer.from(make())).webp({ quality: 78, effort: 6 }).toFile(file)
  console.log(`${path.relative(ROOT, file)}  ${(info.size / 1024).toFixed(1)} KB`)
}
