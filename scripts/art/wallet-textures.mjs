#!/usr/bin/env node
// Bakes the wallet materials' surface textures into small seamless greyscale WebP tiles.
//
//   node scripts/art/wallet-textures.mjs     write public/art/wallet/tex-<name>.webp (tiles and covers)
//
// The textures are drawn with SVG filters (fractal noise, lighting, colour tables) and
// rasterised once here with sharp, so the browser never runs a filter at runtime. They are
// greyscale relief maps: WalletSurface colours them with CSS (background-blend-mode), so one
// tile can serve several palettes. Tiles are seamless (stitchTiles) and 256 to 512 px.
import { mkdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(path.join(ROOT, 'package.json'))
const sharp = require('sharp')
const OUT = path.join(ROOT, 'public/art/wallet')

/**
 * Lighting and blur read neighbouring pixels, so a tile filtered on its own shows seams. Each
 * texture is therefore drawn three tiles wide: every noise source is made once at tile size and
 * repeated with feTile, the rest of the filter runs over the 3 x 3 field, and the centre tile is
 * cut out. The result repeats without a seam.
 */
let TILE = true
const svg = (size, defs, body) => {
  if (!TILE) return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs>${defs}</defs>${body}</svg>`
  const S = size * 3
  let k = 0
  const tiled = defs
    .replace(/x="0" y="0" width="100%" height="100%"/g, `filterUnits="userSpaceOnUse" x="0" y="0" width="${S}" height="${S}"`)
    .replace(/<feTurbulence([^>]*?)(?: result="([^"]+)")?\/>/g, (_, attrs, res) => {
      const id = `t${k++}`
      return `<feTurbulence${attrs} x="0" y="0" width="${size}" height="${size}" result="${id}"/><feTile in="${id}"${res ? ` result="${res}"` : ''}/>`
    })
  const big = body.replaceAll(`width="${size}" height="${size}"`, `width="${S}" height="${S}"`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><defs>${tiled}</defs>${big}</svg>`
}

/** Light from the upper left, as everywhere in the wallet scenes. */
const LIGHT = '<feDistantLight azimuth="225" elevation="48"/>'

const TEXTURES = {
  // Full-grain leather: soft pebbles with a fine pore noise on top.
  leather: (s) =>
    svg(
      s,
      `<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="7" stitchTiles="stitch" result="n"/>
        <feDiffuseLighting in="n" surfaceScale="1.5" diffuseConstant="1.05" lighting-color="#fff" result="l">${LIGHT}</feDiffuseLighting>
        <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="1" seed="3" stitchTiles="stitch" result="p"/>
        <feColorMatrix in="p" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -.6 .32" result="pa"/>
        <feComposite in="pa" in2="l" operator="over" result="m"/>
        <feColorMatrix in="m" type="saturate" values="0"/>
      </filter>`,
      `<rect width="${s}" height="${s}" fill="#fff" filter="url(#f)"/>`,
    ),
  // Saffiano: a fine cross-hatch pressed into the surface.
  saffiano: (s) => {
    let d = ''
    for (let i = -3 * s; i < s * 6; i += 3) d += `M${i} 0l${3 * s} ${3 * s}M${i + 3 * s} 0l${-3 * s} ${3 * s}`
    return svg(
      s,
      `<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="1" seed="5" stitchTiles="stitch" result="n"/>
        <feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .7 -.2" result="na"/>
        <feComposite in="na" in2="SourceGraphic" operator="over"/>
      </filter>`,
      `<g filter="url(#f)"><rect width="${s}" height="${s}" fill="#c8c8c8"/><path d="${d}" stroke="#8a8a8a" stroke-width=".9"/><path d="${d}" stroke="#f4f4f4" stroke-width=".5" transform="translate(-.8 -.6)"/></g>`,
    )
  },
  // Walnut: long grain running across, with darker figure lines.
  walnut: (s) =>
    svg(
      s,
      `<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".0026 .042" numOctaves="3" seed="11" stitchTiles="stitch" result="n"/>
        <feTurbulence type="fractalNoise" baseFrequency=".0052 .0104" numOctaves="2" seed="12" stitchTiles="stitch" result="w"/>
        <feComposite in="n" in2="w" operator="arithmetic" k2=".7" k3=".55" k4="-.12" result="d"/>
        <feColorMatrix in="d" type="saturate" values="0" result="g"/>
        <feComponentTransfer in="g"><feFuncR type="table" tableValues=".42 .66 .5 .74 .46 .7 .52 .78 .48 .72 .56"/><feFuncG type="table" tableValues=".42 .66 .5 .74 .46 .7 .52 .78 .48 .72 .56"/><feFuncB type="table" tableValues=".42 .66 .5 .74 .46 .7 .52 .78 .48 .72 .56"/></feComponentTransfer>
      </filter>`,
      `<rect width="${s}" height="${s}" filter="url(#f)"/>`,
    ),
  // Marble: soft cloudy ground with thin winding veins (iso-lines of a noise field).
  marble: (s) =>
    svg(
      s,
      `<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".0012 .0052" numOctaves="5" seed="21" stitchTiles="stitch" result="t"/>
        <feColorMatrix in="t" values=".33 .33 .33 0 0 .33 .33 .33 0 0 .33 .33 .33 0 0 0 0 0 0 1" result="g"/>
        <feComponentTransfer in="g" result="v"><feFuncR type="table" tableValues="1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 .9 .68 .9 1 1 1 1 1 1 1 1 1 .96 .84 .96 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1"/><feFuncG type="table" tableValues="1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 .9 .68 .9 1 1 1 1 1 1 1 1 1 .96 .84 .96 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1"/><feFuncB type="table" tableValues="1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 .9 .68 .9 1 1 1 1 1 1 1 1 1 .96 .84 .96 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1"/></feComponentTransfer>
        <feGaussianBlur in="v" stdDeviation=".8" result="vb"/>
        <feTurbulence type="fractalNoise" baseFrequency=".0078" numOctaves="3" seed="4" stitchTiles="stitch" result="c"/>
        <feColorMatrix in="c" values=".33 .33 .33 0 .2 .33 .33 .33 0 .2 .33 .33 .33 0 .2 0 0 0 0 1" result="cg"/>
        <feComposite in="vb" in2="cg" operator="arithmetic" k1=".08" k2=".86" k3=".1" k4="-.02"/>
      </filter>`,
      `<rect width="${s}" height="${s}" filter="url(#f)"/>`,
    ),
  // Brushed brass: fine horizontal streaks.
  brushed: (s) =>
    svg(
      s,
      `<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".003 .9" numOctaves="2" seed="2" stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
        <feComponentTransfer><feFuncR type="linear" slope=".6" intercept=".35"/><feFuncG type="linear" slope=".6" intercept=".35"/><feFuncB type="linear" slope=".6" intercept=".35"/></feComponentTransfer>
      </filter>`,
      `<rect width="${s}" height="${s}" filter="url(#f)"/>`,
    ),
  // Plaster wall behind the scenes: a soft lime-wash mottle.
  plaster: (s) =>
    svg(
      s,
      `<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".008" numOctaves="4" seed="9" stitchTiles="stitch" result="n"/>
        <feDiffuseLighting in="n" surfaceScale="1.4" diffuseConstant="1" lighting-color="#fff">${LIGHT}</feDiffuseLighting>
        <feColorMatrix type="saturate" values="0"/>
        <feComponentTransfer><feFuncR type="linear" slope="1.1" intercept="-.08"/><feFuncG type="linear" slope="1.1" intercept="-.08"/><feFuncB type="linear" slope="1.1" intercept="-.08"/></feComponentTransfer>
      </filter>`,
      `<rect width="${s}" height="${s}" fill="#fff" filter="url(#f)"/>`,
    ),
}

// Tiles repeat; covers are single images stretched over a whole scene (no repeat, so no seam).
const SIZES = { leather: 256, saffiano: 96, walnut: 384, brushed: 256 }
const COVERS = { marble: [1400, 880], plaster: [1200, 760] }

mkdirSync(OUT, { recursive: true })
let total = 0
for (const [name, fn] of Object.entries(TEXTURES)) {
  const file = path.join(OUT, `tex-${name}.webp`)
  let img
  if (COVERS[name]) {
    const [w, h] = COVERS[name]
    TILE = false
    img = sharp(Buffer.from(fn(w))).extract({ left: 0, top: 0, width: w, height: h })
  } else {
    const size = SIZES[name]
    TILE = true
    img = sharp(Buffer.from(fn(size))).extract({ left: size, top: size, width: size, height: size })
  }
  await img.greyscale().webp({ quality: 55, effort: 6 }).toFile(file)
  const bytes = statSync(file).size
  total += bytes
  console.log(`tex-${name}.webp  ${COVERS[name] ? COVERS[name].join('x') : SIZES[name] + 'px tile'}  ${bytes} B`)
}
console.log(`total ${total} B`)
