// Renders every logo in its tile at 32, 48 and 96 px on the paper background and saves a PNG.
// Usage: node scripts/logos/sheet.mjs [out.png]
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const out = process.argv[2] ?? '/tmp/claude-0/s/141783719509/scratchpad/logo-refs/sheet.png'
const logos = JSON.parse(await readFile(path.join(root, 'src/data/guide/programme-logos.json'), 'utf8'))
const tile = (l, s) => {
  const inner = Math.round(s * (1 - 2 * l.pad))
  return `<span style="display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:${s}px;height:${s}px;background:#fff;border:1px solid rgb(0 0 0/.1);border-radius:${Math.max(4, Math.round(s * 0.22))}px;overflow:hidden"><img src="${pathToFileURL(path.join(root, 'public', l.src))}" style="width:${inner}px;height:${inner}px;object-fit:contain;display:block"></span>`
}
const rows = Object.entries(logos).map(([slug, l]) => `<tr><td style="font:12px sans-serif;width:230px">${slug} (${l.kind})</td><td>${tile(l, 32)}</td><td>${tile(l, 48)}</td><td>${tile(l, 96)}</td></tr>`).join('')
const html = `<body style="margin:16px;background:#F7F2EA"><table cellspacing="6">${rows}</table></body>`
const f = path.join(path.dirname(out), 'sheet.html')
await writeFile(f, html)
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 560, height: 800 } })
await p.goto(pathToFileURL(f).href)
await p.screenshot({ path: out, fullPage: true })
await b.close()
console.log('wrote', out)
