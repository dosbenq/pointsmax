#!/usr/bin/env node
// Redraws of cards whose bank publishes no usable front-face image to us (HDFC serves its card art from a
// host we cannot reach; a few others have only tilted promotional shots). Each is a flat SVG in one house
// style, drawn from a reference picture: the card's real colours, layout, chip and printed name. They leave
// out network marks (Visa, Mastercard, RuPay, Diners Club), bank logos (the bank is set in plain type) and
// holograms. Marked "redrawn" in research/card-images.json; process.mjs turns them into public/cards/*.webp.
//
//   node scripts/card-images/redraw/generate.mjs      writes scripts/card-images/redraw/<slug>.svg
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const LAND = [960, 605]
const PORT = [605, 960]
const FONT = "Inter, 'Helvetica Neue', Arial, sans-serif"

const n = (v) => Number(v.toFixed(1))

function text(x, y, str, { size = 30, weight = 600, spacing = 0.12, fill = '#fff', anchor = 'start', opacity = 1, rotate = 0 } = {}) {
  const t = rotate ? ` transform="rotate(${rotate} ${n(x)} ${n(y)})"` : ''
  return `<text x="${n(x)}" y="${n(y)}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" letter-spacing="${n(size * spacing)}" fill="${fill}" fill-opacity="${opacity}" text-anchor="${anchor}"${t}>${str}</text>`
}

/** An EMV chip: a rounded plate with the usual contact lines. */
function chip(x, y, w, h, kind = 'gold') {
  const [a, b, c] = kind === 'gold' ? ['#f4e2a8', '#c39c4f', '#ecd493'] : ['#f1f1f3', '#9c9ea4', '#d9dadd']
  const line = 'rgb(60 45 20 / 0.45)'
  const r = h * 0.16
  const id = `chip${Math.round(x)}${Math.round(y)}`
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
<g><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" fill="url(#${id})"/>
<g fill="none" stroke="${line}" stroke-width="${n(h * 0.022)}">
<rect x="${n(x + w * 0.3)}" y="${n(y + h * 0.3)}" width="${n(w * 0.4)}" height="${n(h * 0.4)}" rx="${n(r * 0.6)}"/>
<path d="M${n(x)} ${n(y + h * 0.3)}H${n(x + w * 0.3)}M${n(x)} ${n(y + h * 0.7)}H${n(x + w * 0.3)}M${n(x + w * 0.7)} ${n(y + h * 0.3)}H${n(x + w)}M${n(x + w * 0.7)} ${n(y + h * 0.7)}H${n(x + w)}M${n(x + w * 0.5)} ${n(y)}V${n(y + h * 0.3)}M${n(x + w * 0.5)} ${n(y + h * 0.7)}V${n(y + h)}"/></g></g>`
}

/** The contactless symbol: four arcs. */
function contactless(cx, cy, s, fill = '#fff', opacity = 0.9) {
  let d = ''
  for (let i = 0; i < 4; i++) {
    const r = s * (0.3 + i * 0.26)
    const a = 0.62
    d += `M${n(cx + Math.cos(-a) * r)} ${n(cy + Math.sin(-a) * r)}A${n(r)} ${n(r)} 0 0 1 ${n(cx + Math.cos(a) * r)} ${n(cy + Math.sin(a) * r)}`
  }
  return `<path d="${d}" fill="none" stroke="${fill}" stroke-opacity="${opacity}" stroke-width="${n(s * 0.12)}" stroke-linecap="round"/>`
}

/** A looped (infinity) ribbon, for the Kotak cards. */
function loop(cx, cy, w, h, stops, stroke) {
  const id = `loop${Math.round(cx)}${Math.round(cy)}`
  const hw = w / 2
  const hh = h / 2
  const d = `M${n(cx)} ${n(cy)}C${n(cx + hw * 0.25)} ${n(cy - hh * 1.4)} ${n(cx + hw)} ${n(cy - hh * 1.4)} ${n(cx + hw)} ${n(cy)}S${n(cx + hw * 0.25)} ${n(cy + hh * 1.4)} ${n(cx)} ${n(cy)}S${n(cx - hw)} ${n(cy - hh * 1.4)} ${n(cx - hw)} ${n(cy)}S${n(cx - hw * 0.25)} ${n(cy + hh * 1.4)} ${n(cx)} ${n(cy)}Z`
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient></defs>
<path d="${d}" fill="none" stroke="url(#${id})" stroke-width="${n(stroke)}" stroke-linejoin="round" stroke-linecap="round"/>`
}

function card([W, H], defs, body) {
  const r = n(W * 0.037)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><clipPath id="card"><rect width="${W}" height="${H}" rx="${r}" ry="${r}"/></clipPath>${defs}</defs>
<g clip-path="url(#card)">${body}</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="${r}" ry="${r}" fill="none" stroke="#fff" stroke-opacity=".12"/>
</svg>
`
}

const grad = (id, x1, y1, x2, y2, stops) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, op = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${op}"/>`).join('')}</linearGradient>`
const radial = (id, cx, cy, r, stops) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, op = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${op}"/>`).join('')}</radialGradient>`

const [LW, LH] = LAND
const [PW, PH] = PORT
const cards = {}

// Tata Neu Infinity: portrait, purple with a large lilac N.
cards['hdfc-tata-neu-infinity'] = card(PORT,
  grad('bg', 0, 0, 1, 1, [[0, '#2b1560'], [1, '#3a1f7e']]) + grad('n', 0, 0, 1, 1, [[0, '#b58cff'], [1, '#8f5cf0']]),
  `<rect width="${PW}" height="${PH}" fill="url(#bg)"/>
<path d="M${PW * 0.3} ${PH * 0.66}L${PW * 0.38} ${PH * 0.42}Q${PW * 0.4} ${PH * 0.37} ${PW * 0.46} ${PH * 0.37}Q${PW * 0.52} ${PH * 0.37} ${PW * 0.54} ${PH * 0.44}L${PW * 0.58} ${PH * 0.56}L${PW * 0.64} ${PH * 0.4}L${PW * 0.72} ${PH * 0.44}L${PW * 0.6} ${PH * 0.66}Q${PW * 0.58} ${PH * 0.71} ${PW * 0.52} ${PH * 0.7}Q${PW * 0.47} ${PH * 0.69} ${PW * 0.45} ${PH * 0.63}L${PW * 0.42} ${PH * 0.55}L${PW * 0.38} ${PH * 0.66}Z" fill="url(#n)"/>
${text(PW * 0.09, PH * 0.085, 'TATA', { size: 20, spacing: 0.2, weight: 700 })}
${text(PW * 0.09, PH * 0.115, 'NEUCARD', { size: 30, spacing: 0.02, weight: 600 })}
<rect x="${n(PW * 0.43)}" y="${n(PH * 0.15)}" width="${n(PW * 0.14)}" height="${n(PH * 0.075)}" rx="8" fill="#f3efc2"/>
${contactless(PW * 0.86, PH * 0.2, 34)}
${text(PW * 0.09, PH * 0.9, 'HDFC BANK', { size: 22, spacing: 0.16 })}`)

// Tata Neu Plus: portrait, cyan to violet with a light N.
cards['hdfc-tata-neu-plus'] = card(PORT,
  grad('bg', 0, 1, 1, 0, [[0, '#24c0e0'], [0.45, '#3d7bd9'], [1, '#6a3fc0']]) + grad('n', 0, 1, 0, 0, [[0, '#fff', 0.1], [1, '#fff', 0.38]]),
  `<rect width="${PW}" height="${PH}" fill="url(#bg)"/>
<path d="M${PW * 0.1} ${PH * 0.94}L${PW * 0.22} ${PH * 0.36}L${PW * 0.42} ${PH * 0.36}L${PW * 0.6} ${PH * 0.66}L${PW * 0.64} ${PH * 0.36}L${PW * 0.86} ${PH * 0.36}L${PW * 0.74} ${PH * 0.94}L${PW * 0.54} ${PH * 0.94}L${PW * 0.36} ${PH * 0.64}L${PW * 0.32} ${PH * 0.94}Z" fill="url(#n)"/>
${text(PW * 0.09, PH * 0.085, 'TATA', { size: 20, spacing: 0.2, weight: 700 })}
${text(PW * 0.09, PH * 0.115, 'NEUCARD+', { size: 30, spacing: 0.02, weight: 600 })}
${chip(PW * 0.4, PH * 0.15, PW * 0.14, PH * 0.075, 'gold')}
${contactless(PW * 0.86, PH * 0.2, 34)}
${text(PW * 0.09, PH * 0.9, 'HDFC BANK', { size: 22, spacing: 0.16 })}`)

// Amex Centurion: black with a gold keyline, the centurion in an oval.
cards['amex-india-centurion'] = card(LAND,
  grad('bg', 0, 0, 1, 1, [[0, '#0a0a0a'], [1, '#1a1a1a']]) + grad('gold', 0, 0, 1, 1, [[0, '#d9c28c'], [1, '#9c8450']]),
  `<rect width="${LW}" height="${LH}" fill="url(#bg)"/>
<rect x="14" y="14" width="${LW - 28}" height="${LH - 28}" rx="24" fill="none" stroke="url(#gold)" stroke-opacity=".5" stroke-width="2"/>
${text(LW * 0.5, LH * 0.16, 'AMERICAN EXPRESS', { size: 36, weight: 700, spacing: 0.08, anchor: 'middle', fill: '#cdb784' })}
${chip(LW * 0.09, LH * 0.34, LW * 0.115, LH * 0.17, 'silver')}
<clipPath id="oval"><ellipse cx="${LW * 0.5}" cy="${LH * 0.52}" rx="${LW * 0.082}" ry="${LH * 0.176}"/></clipPath>
<ellipse cx="${LW * 0.5}" cy="${LH * 0.52}" rx="${LW * 0.095}" ry="${LH * 0.2}" fill="none" stroke="#cdb784" stroke-opacity=".8" stroke-width="3"/>
<ellipse cx="${LW * 0.5}" cy="${LH * 0.52}" rx="${LW * 0.082}" ry="${LH * 0.176}" fill="#cdb784" fill-opacity=".1"/>
<g clip-path="url(#oval)" stroke="#cdb784" stroke-opacity=".35" stroke-width="1.2">${Array.from({ length: 28 }, (_, i) => `<path d="M${n(LW * 0.5 + (i - 13.5) * 9)} ${n(LH * 0.3)}L${n(LW * 0.5 + (i - 13.5) * 3)} ${n(LH * 0.74)}"/>`).join('')}</g>
${contactless(LW * 0.81, LH * 0.42, 34, '#cdb784', 1)}`)

// Kotak Solitaire: midnight blue, copper loop.
cards['kotak-solitaire'] = card(LAND,
  grad('bg', 0, 0, 1, 1, [[0, '#151433'], [0.55, '#23265f'], [1, '#2e3380']]) + radial('gl', 0.25, 0.1, 0.8, [[0, '#8d96ff', 0.22], [1, '#8d96ff', 0]]),
  `<rect width="${LW}" height="${LH}" fill="url(#bg)"/><rect width="${LW}" height="${LH}" fill="url(#gl)"/>
${loop(LW * 0.55, LH * 0.56, LW * 0.36, LH * 0.3, [[0, '#f3c1a0'], [0.5, '#b8734f'], [1, '#e6a47f']], 30)}
${text(LW * 0.06, LH * 0.13, 'kotak', { size: 34, weight: 700, spacing: 0 })}
${text(LW * 0.2, LH * 0.13, '|  Solitaire', { size: 28, weight: 400, spacing: 0.04, fill: '#e8c7b0' })}
${chip(LW * 0.07, LH * 0.36, LW * 0.1, LH * 0.15, 'silver')}`)

// Kotak Air+: silver with a grey loop and AIR+ at the top right.
cards['kotak-air-plus'] = card(LAND,
  grad('bg', 0, 0, 1, 1, [[0, '#eeeeef'], [0.5, '#c4c5c8'], [1, '#a2a3a8']]) + radial('gl', 0.2, 0.05, 0.7, [[0, '#fff', 0.6], [1, '#fff', 0]]),
  `<rect width="${LW}" height="${LH}" fill="url(#bg)"/><rect width="${LW}" height="${LH}" fill="url(#gl)"/>
${loop(LW * 0.55, LH * 0.58, LW * 0.36, LH * 0.3, [[0, '#f4f4f5'], [0.5, '#6e7076'], [1, '#d8d9dc']], 30)}
${text(LW * 0.06, LH * 0.13, 'kotak', { size: 34, weight: 700, spacing: 0, fill: '#2e3036' })}
${text(LW * 0.94, LH * 0.13, 'AIR+', { size: 32, weight: 700, spacing: 0.06, anchor: 'end', fill: '#fff' })}
${chip(LW * 0.07, LH * 0.36, LW * 0.1, LH * 0.15, 'silver')}`)

// Kotak Air+ Prime: a darker silver, with Prime beside AIR+.
cards['kotak-air-plus-prime'] = card(LAND,
  grad('bg', 0, 0, 1, 1, [[0, '#d9dadd'], [0.5, '#a9aaaf'], [1, '#7f8086']]) + radial('gl', 0.2, 0.05, 0.7, [[0, '#fff', 0.45], [1, '#fff', 0]]),
  `<rect width="${LW}" height="${LH}" fill="url(#bg)"/><rect width="${LW}" height="${LH}" fill="url(#gl)"/>
${loop(LW * 0.55, LH * 0.58, LW * 0.36, LH * 0.3, [[0, '#eeeeef'], [0.5, '#55575d'], [1, '#c4c5c9']], 30)}
${text(LW * 0.06, LH * 0.13, 'kotak', { size: 34, weight: 700, spacing: 0, fill: '#25262b' })}
${text(LW * 0.94, LH * 0.13, 'AIR+', { size: 32, weight: 700, spacing: 0.06, anchor: 'end', fill: '#fff' })}
${text(LW * 0.94, LH * 0.2, 'Prime', { size: 22, weight: 400, spacing: 0.06, anchor: 'end', fill: '#fff', opacity: 0.9 })}
${chip(LW * 0.07, LH * 0.36, LW * 0.1, LH * 0.15, 'silver')}`)

mkdirSync(HERE, { recursive: true })
for (const [slug, svg] of Object.entries(cards)) writeFileSync(path.join(HERE, `${slug}.svg`), svg)
console.log(`wrote ${Object.keys(cards).length} SVGs to ${path.relative(process.cwd(), HERE)}`)
