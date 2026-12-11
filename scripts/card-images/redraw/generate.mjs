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

// ---- v4 redraws: the sixteen cards that had no usable flat image ----------------------------------------
// Shared pieces for these cards. Network marks, bank logos and holograms are left out as above; the bank is
// set in plain type.

/** A small deterministic scatter of stars: [x, y, r, opacity] inside a box. */
function stars(seed, count, x0, y0, x1, y1) {
  let s = seed
  const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296)
  return Array.from({ length: count }, () => {
    const r = 0.8 + rnd() * 1.8
    return `<circle cx="${n(x0 + rnd() * (x1 - x0))}" cy="${n(y0 + rnd() * (y1 - y0))}" r="${n(r)}" fill="#fff" fill-opacity="${n(0.3 + rnd() * 0.6)}"/>`
  }).join('')
}

/** HDFC Bank set in plain type, top right (the real card has the bank logo there). */
const hdfcName = (fill = '#fff', opacity = 0.92) => text(LW * 0.94, LH * 0.13, 'HDFC BANK', { size: 22, spacing: 0.16, anchor: 'end', fill, opacity })

/** A stylised world map, drawn in a 200 x 100 box and placed with a transform. */
function worldMap(x, y, w, fill, opacity) {
  const s = w / 200
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})" fill="${fill}" fill-opacity="${opacity}">
<path d="M18 18L40 10L62 12L70 22L62 34L52 40L48 52L40 46L30 36L20 30Z"/><path d="M72 8L88 6L86 18L76 20Z"/>
<path d="M48 56L62 56L70 68L62 86L54 94L50 78L46 64Z"/><path d="M92 18L112 14L118 24L106 30L94 30Z"/>
<path d="M94 36L118 34L128 48L120 68L108 78L100 62L90 46Z"/><path d="M114 14L170 10L190 22L180 40L160 48L148 60L138 48L124 40L116 26Z"/>
<path d="M158 68L184 66L188 80L168 86L158 78Z"/></g>`
}

/** Fine curved flight lines across a map. */
function arcs(x, y, w, h, stroke, opacity) {
  let d = ''
  for (let i = 0; i < 7; i++) d += `M${n(x)} ${n(y + h)}Q${n(x + w * (0.3 + i * 0.1))} ${n(y - h * (0.1 + i * 0.12))} ${n(x + w)} ${n(y + h * (0.1 + i * 0.1))}`
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="1.2"/>`
}

/** The printed type of the old HDFC cards: letter-spaced capitals, top left. */
const productName = (str, fill = '#fff', size = 30) => text(LW * 0.07, LH * 0.17, str, { size, weight: 500, spacing: 0.22, fill })

const dinersName = (fill = '#fff') => `${text(LW * 0.1, LH * 0.14, 'Diners Club', { size: 36, weight: 400, spacing: 0, fill }).replace(FONT, "Georgia, 'Times New Roman', serif")}
${text(LW * 0.1, LH * 0.185, 'INTERNATIONAL', { size: 15, weight: 500, spacing: 0.08, fill })}`

/** Diners Club cards: a tinted world map with flight arcs. */
function dinersCard(bgStops, mapFill, mapOpacity, extra = '') {
  return card(LAND,
    grad('bg', 0, 0, 1, 1, bgStops) + radial('gl', 0.7, 0.1, 0.7, [[0, '#fff', 0.2], [1, '#fff', 0]]),
    `<rect width="${LW}" height="${LH}" fill="url(#bg)"/><rect width="${LW}" height="${LH}" fill="url(#gl)"/>
${arcs(LW * 0.1, LH * 0.52, LW * 0.9, LH * 0.45, '#fff', 0.2)}
${worldMap(LW * 0.17, LH * 0.34, LW * 0.8, mapFill, mapOpacity)}
${dinersName()}${extra}${hdfcName()}
${chip(LW * 0.09, LH * 0.37, LW * 0.115, LH * 0.17, 'silver')}`)
}

cards['hdfc-diners-premium'] = dinersCard([[0, '#7a3f45'], [0.5, '#5b2b31'], [1, '#42191f']], '#7a4a50', 0.9)
cards['hdfc-diners-clubmiles'] = dinersCard([[0, '#7a3f45'], [0.5, '#5b2b31'], [1, '#42191f']], '#7a4a50', 0.9,
  text(LW * 0.28, LH * 0.34, 'CLUBMILES', { size: 26, weight: 700, spacing: 0.14, fill: '#e6b92f' }))
cards['hdfc-diners-rewardz'] = dinersCard([[0, '#0d2f7a'], [0.5, '#1458b8'], [1, '#0a3a8c']], '#9fd0f5', 0.75)

// Regalia and Doctor's Regalia: black with a gold sunrise over the earth and a field of stars.
function regaliaCard(extra = '') {
  return card(LAND,
    grad('bg', 0, 0, 1, 1, [[0, '#0b0a08'], [1, '#17130a']]) + radial('sun', 0.5, 0.5, 0.5, [[0, '#fff3c4', 0.95], [0.25, '#e0b657', 0.6], [1, '#b8892f', 0]]) + grad('earth', 0, 0, 1, 1, [[0, '#6e5a2c'], [0.5, '#2c2412'], [1, '#14100a']]),
    `<rect width="${LW}" height="${LH}" fill="url(#bg)"/>
${stars(7, 46, LW * 0.05, LH * 0.05, LW * 0.95, LH * 0.62)}
<circle cx="${LW * 0.62}" cy="${LH * 1.72}" r="${LH * 1.1}" fill="url(#earth)" stroke="#d9b45a" stroke-opacity=".7" stroke-width="3"/>
<ellipse cx="${LW * 0.46}" cy="${LH * 0.64}" rx="${LW * 0.3}" ry="${LH * 0.16}" fill="url(#sun)"/>
${text(LW * 0.07, LH * 0.17, 'REGALIA', { size: 34, weight: 400, spacing: 0.16, fill: '#c9a24f' }).replace(FONT, "Georgia, 'Times New Roman', serif")}
${hdfcName('#fff', 0.92)}${extra}
${chip(LW * 0.09, LH * 0.37, LW * 0.115, LH * 0.17, 'gold')}
${contactless(LW * 0.55, LH * 0.15, 30, '#e6e0cf', 0.9)}`)
}
cards['hdfc-regalia'] = regaliaCard()
cards['hdfc-doctors-regalia'] = regaliaCard(text(LW * 0.07, LH * 0.93, 'MBBS MD', { size: 14, weight: 500, spacing: 0.2, fill: '#c9a24f', opacity: 0.85 }))

// All Miles: black, a faint horizon glow, gold AllMiles lettering with a small aircraft.
cards['hdfc-all-miles'] = card(LAND,
  grad('bg', 0, 0, 1, 1, [[0, '#0d0d0e'], [1, '#262626']]) + radial('gl', 0.5, 0.5, 0.5, [[0, '#e8e8e8', 0.85], [0.5, '#bdbdbd', 0.35], [1, '#bdbdbd', 0]]),
  `<rect width="${LW}" height="${LH}" fill="url(#bg)"/>
${stars(21, 40, LW * 0.35, LH * 0.05, LW * 0.95, LH * 0.5)}
<ellipse cx="${LW * 0.55}" cy="${LH * 0.98}" rx="${LW * 0.7}" ry="${LH * 0.34}" fill="url(#gl)"/>
<ellipse cx="${LW * 0.55}" cy="${LH * 1.1}" rx="${LW * 0.52}" ry="${LH * 0.3}" fill="#0d0d0e" stroke="#bdbdbd" stroke-opacity=".5" stroke-width="2"/>
${text(LW * 0.07, LH * 0.17, 'ALLMILES', { size: 32, weight: 500, spacing: 0.1, fill: '#d6a43a' })}
<path d="M${LW * 0.34} ${LH * 0.165}l${LW * 0.06} -${LH * 0.02}l-${LW * 0.045} ${LH * 0.032}z" fill="#d6a43a"/>
${hdfcName()}
${chip(LW * 0.09, LH * 0.37, LW * 0.115, LH * 0.17, 'gold')}`)

// MoneyBack: pale blue, white MoneyBack lettering, a cart with an @ in front of it.
cards['hdfc-moneyback'] = card(LAND,
  grad('bg', 0, 0, 1, 1, [[0, '#9cc4ee'], [0.5, '#6ea5e0'], [1, '#4d8ad2']]) + radial('gl', 0.3, 0.1, 0.8, [[0, '#fff', 0.55], [1, '#fff', 0]]),
  `<rect width="${LW}" height="${LH}" fill="url(#bg)"/><rect width="${LW}" height="${LH}" fill="url(#gl)"/>
<g fill="none" stroke="#2f6fc4" stroke-linecap="round" stroke-linejoin="round" stroke-width="11"><path d="M${LW * 0.9} ${LH * 0.25}H${LW * 0.82}L${LW * 0.74} ${LH * 0.52}H${LW * 0.5}"/><path d="M${LW * 0.54} ${LH * 0.34}H${LW * 0.79}M${LW * 0.52} ${LH * 0.43}H${LW * 0.765}"/></g>
<circle cx="${LW * 0.745}" cy="${LH * 0.62}" r="12" fill="#2f6fc4"/>
${text(LW * 0.36, LH * 0.5, '@', { size: 110, weight: 700, spacing: 0, fill: '#2f6fc4' })}
${text(LW * 0.07, LH * 0.17, 'MoneyBack', { size: 40, weight: 700, spacing: 0, fill: '#fff' })}
${text(LW * 0.94, LH * 0.13, 'HDFC BANK', { size: 22, spacing: 0.16, anchor: 'end', fill: '#1d3f85' })}
${chip(LW * 0.09, LH * 0.37, LW * 0.115, LH * 0.17, 'gold')}
${contactless(LW * 0.9, LH * 0.3, 28, '#2a4f94', 0.9)}`)

// Edge, Superia, Solitaire: a woven pattern over a swirl of light. The Edge cards pair the name with a
// lower-case "edge", as printed.
function patternCard(bgStops, glow, dot, name, nameExtra = '', extra = '') {
  return card(LAND,
    grad('bg', 0, 0, 1, 1, bgStops) + radial('gl', 0.55, 0.5, 0.55, [[0, glow, 0.5], [1, glow, 0]]) +
    `<pattern id="wv" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="4.6" fill="none" stroke="${dot}" stroke-opacity=".6" stroke-width="1.4"/><circle cx="0" cy="0" r="2" fill="${dot}" fill-opacity=".25"/><circle cx="14" cy="14" r="2" fill="${dot}" fill-opacity=".25"/></pattern>`,
    `<rect width="${LW}" height="${LH}" fill="url(#bg)"/><rect width="${LW}" height="${LH}" fill="url(#wv)"/><rect width="${LW}" height="${LH}" fill="url(#gl)"/>
<g fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="3">${[1, 2, 3, 4, 5].map((k) => `<ellipse cx="${LW * 0.55}" cy="${LH * 0.55}" rx="${LW * 0.08 * k}" ry="${LH * 0.05 * k}" transform="rotate(${-20 + k * 4} ${LW * 0.55} ${LH * 0.55})"/>`).join('')}</g>
${extra}${name}${nameExtra}${hdfcName()}
${chip(LW * 0.09, LH * 0.37, LW * 0.115, LH * 0.17, 'silver')}`)
}
const edgeName = (a, b = 'edge') => `${text(LW * 0.07, LH * 0.17, a, { size: 28, weight: 500, spacing: 0.2 })}${text(LW * 0.07 + a.length * 26, LH * 0.17, b, { size: 28, weight: 400, spacing: 0.04 }).replace(FONT, "Georgia, 'Times New Roman', serif")}`
cards['hdfc-platinum-edge'] = patternCard([[0, '#4b4d57'], [0.5, '#2c2d35'], [1, '#17181d']], '#aeb0bd', '#cfd1db', edgeName('PLATINUM'))
cards['hdfc-titanium-edge'] = patternCard([[0, '#3e86c0'], [0.5, '#2b6aa6'], [1, '#1d4f86']], '#a9d4f5', '#d8ecff', edgeName('TITANIUM'))
cards['hdfc-superia'] = patternCard([[0, '#8a5a99'], [0.5, '#6a3a7e'], [1, '#4b2760']], '#d9b0e8', '#e9d2f2', productName('SUPERIA'))
cards['hdfc-solitaire'] = patternCard([[0, '#8a2a86'], [0.5, '#651766'], [1, '#42104a']], '#e9a8e8', '#d6b0d8', productName('SOLITAIRE'), '',
  `<g transform="translate(${LW * 0.52} ${LH * 0.34})"><path d="M-62 -10L-30 -42H30L62 -10L0 56Z" fill="#f3d6f2" fill-opacity=".85" stroke="#fff" stroke-opacity=".8" stroke-width="2"/><path d="M-62 -10H62M-30 -42L-14 -10L0 56L14 -10L30 -42M-14 -10H14" fill="none" stroke="#c78fc6" stroke-width="2"/></g>
<circle cx="${LW * 0.3}" cy="${LH * 0.3}" r="12" fill="#f3d6f2" fill-opacity=".8"/><circle cx="${LW * 0.74}" cy="${LH * 0.3}" r="15" fill="#f3d6f2" fill-opacity=".8"/>`)

// Regalia Activ: no reference picture of the card face could be found. A restrained HDFC card.
cards['hdfc-regalia-activ'] = card(LAND,
  grad('bg', 0, 0, 1, 1, [[0, '#14284f'], [1, '#0c1a38']]) + grad('gold', 0, 0, 1, 1, [[0, '#d9c28c'], [1, '#9c8450']]),
  `<rect width="${LW}" height="${LH}" fill="url(#bg)"/>
${text(LW * 0.07, LH * 0.17, 'REGALIA', { size: 34, weight: 400, spacing: 0.16, fill: '#cdb784' }).replace(FONT, "Georgia, 'Times New Roman', serif")}
${text(LW * 0.07, LH * 0.25, 'ACTIV', { size: 22, weight: 500, spacing: 0.3, fill: '#cdb784' })}
${hdfcName()}
${chip(LW * 0.09, LH * 0.37, LW * 0.115, LH * 0.17, 'gold')}
${contactless(LW * 0.55, LH * 0.15, 30, '#e6e0cf', 0.9).replace('M', 'M')}`)

// Solitaire (HDFC) done above. SBI Aurum: matte black, gold AURUM, a band of dots that thickens into the chip.
{
  let dots = ''
  const cols = 44
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < 5; j++) {
      const t = i / (cols - 1)
      const r = (0.7 + 3.2 * t) * (1 - Math.abs(j - 2) * 0.17)
      dots += `<circle cx="${n(LW * 0.09 + t * LW * 0.64)}" cy="${n(LH * 0.5 + (j - 2) * 11)}" r="${n(r)}" fill="#e6c24a" fill-opacity="${n(0.5 + 0.5 * t)}"/>`
    }
  }
  cards['sbi-card-aurum'] = card(LAND,
    grad('bg', 0, 0, 1, 1, [[0, '#1a1a1c'], [1, '#0c0c0d']]),
    `<rect width="${LW}" height="${LH}" fill="url(#bg)"/>
${text(LW * 0.09, LH * 0.4, 'AURUM', { size: 40, weight: 300, spacing: 0.08, fill: '#e6c24a' })}
${dots}
${chip(LW * 0.76, LH * 0.425, LW * 0.12, LH * 0.15, 'gold')}`)
}

// Axis Magnus for Burgundy: portrait, black with a burgundy feather.
cards['axis-magnus-for-burgundy'] = card(PORT,
  grad('bg', 0, 0, 1, 1, [[0, '#151314'], [1, '#0b0a0b']]) + grad('fe', 0, 1, 1, 0, [[0, '#5e0f30'], [0.6, '#a8234f'], [1, '#d24470']]),
  `<rect width="${PW}" height="${PH}" fill="url(#bg)"/>
<g transform="rotate(-35 ${PW * 0.58} ${PH * 0.64})"><path d="M${PW * 0.58 - 290} ${PH * 0.64}Q${PW * 0.58} ${PH * 0.64 - 120} ${PW * 0.58 + 290} ${PH * 0.64}Q${PW * 0.58} ${PH * 0.64 + 95} ${PW * 0.58 - 290} ${PH * 0.64}Z" fill="url(#fe)"/>
<path d="M${PW * 0.58 - 290} ${PH * 0.64}H${PW * 0.58 + 260}" stroke="#e58aa8" stroke-opacity=".5" stroke-width="3"/></g>
<circle cx="${PW * 0.5}" cy="${PH * 0.69}" r="11" fill="#fff" fill-opacity=".4"/>
${text(PW * 0.1, PH * 0.085, 'MAGNUS', { size: 34, weight: 500, spacing: 0.1, opacity: 0.85 })}
${contactless(PW * 0.12, PH * 0.17, 38, '#fff', 0.85)}
${chip(PW * 0.47, PH * 0.1, PW * 0.23, PH * 0.11, 'gold')}
${text(PW * 0.1, PH * 0.93, 'AXIS BANK', { size: 30, weight: 500, spacing: 0.14, opacity: 0.85 })}`)

// Axis Olympus: the design was not confirmed from any reliable picture. A restrained card in Axis colours.
cards['axis-olympus'] = card(LAND,
  grad('bg', 0, 0, 1, 1, [[0, '#26141c'], [1, '#12090d']]) + grad('gold', 0, 0, 1, 1, [[0, '#d9c28c'], [1, '#9c8450']]),
  `<rect width="${LW}" height="${LH}" fill="url(#bg)"/>
<rect x="14" y="14" width="${LW - 28}" height="${LH - 28}" rx="24" fill="none" stroke="url(#gold)" stroke-opacity=".45" stroke-width="2"/>
${text(LW * 0.07, LH * 0.17, 'AXIS BANK', { size: 24, weight: 500, spacing: 0.14, opacity: 0.9 })}
${text(LW * 0.07, LH * 0.8, 'OLYMPUS', { size: 44, weight: 300, spacing: 0.22, fill: '#cdb784' })}
${chip(LW * 0.09, LH * 0.37, LW * 0.115, LH * 0.17, 'gold')}
${contactless(LW * 0.9, LH * 0.45, 30, '#cdb784', 0.9)}`)

// Axis Bank, no product: a neutral burgundy card for the "other eligible cards" tile.
cards['axis-other-eligible-cards'] = card(LAND,
  grad('bg', 0, 0, 1, 1, [[0, '#8e2a52'], [0.5, '#6f1a3d'], [1, '#52112d']]) + radial('gl', 0.2, 0.05, 0.8, [[0, '#fff', 0.2], [1, '#fff', 0]]),
  `<rect width="${LW}" height="${LH}" fill="url(#bg)"/><rect width="${LW}" height="${LH}" fill="url(#gl)"/>
${text(LW * 0.07, LH * 0.17, 'AXIS BANK', { size: 30, weight: 600, spacing: 0.14 })}
${chip(LW * 0.09, LH * 0.37, LW * 0.115, LH * 0.17, 'gold')}
${contactless(LW * 0.9, LH * 0.45, 30, '#fff', 0.9)}`)

mkdirSync(HERE, { recursive: true })
for (const [slug, svg] of Object.entries(cards)) writeFileSync(path.join(HERE, `${slug}.svg`), svg)
console.log(`wrote ${Object.keys(cards).length} SVGs to ${path.relative(process.cwd(), HERE)}`)
