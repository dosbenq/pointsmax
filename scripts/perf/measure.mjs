#!/usr/bin/env node
// Measures every route type on a throttled phone (4x CPU, ~1.6 Mbps, 150 ms
// latency, 390 px wide), cold cache, against the built app (`npm run build`
// first). Prints a table and, with --json <file>, writes the raw numbers.
//
//   npm run perf                       # median of 3 runs per route
//   npm run perf -- --runs 5 --json /tmp/perf.json
//
// Per route: JS transferred and parsed (decoded) size, HTML size, LCP, total
// blocking time (long tasks after FCP), time to interactive (end of the last
// long task before a 3 s quiet window) and, on pages with an island that
// marks itself `data-hydrated`, the time it hydrated; CLS.
//
// Needs Playwright with Chromium (not a project dependency; resolved from
// NODE_PATH or a global install). Not run in CI.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  console.error('Playwright is not installed. Install it globally (npm i -g playwright && npx playwright install chromium) or set NODE_PATH.')
  process.exit(1)
}

const args = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}
const RUNS = Number(arg('runs', 3))
const JSON_OUT = arg('json', null)
const ONLY = arg('only', null)
const PORT = Number(process.env.PERF_PORT ?? 4020)
const BASE = process.env.PERF_BASE_URL ?? `http://127.0.0.1:${PORT}`

export const ROUTES = [
  ['home', '/'],
  ['wallet', '/wallet'],
  ['wallet (shared)', '/wallet?w=1~hdfc-infinia.150000_axis-atlas~g:singapore-krisflyer.80000~m:marble-stand'],
  ['cards index', '/cards'],
  ['card', '/cards/axis-atlas'],
  ['banks index', '/banks'],
  ['bank', '/banks/hdfc'],
  ['programmes index', '/programs'],
  ['programme', '/programs/singapore-krisflyer'],
  ['compare', '/compare'],
  ['changes', '/changes'],
  ['guides index', '/guides'],
  ['guide', '/guides/cards-that-transfer-to-air-india-maharaja-club'],
  ['how we check', '/how-we-check'],
  ['privacy', '/privacy'],
  ['404', '/not-a-real-page'],
]

const INIT = () => {
  const m = { lcp: 0, cls: 0, fcp: 0, long: [], hydrated: null }
  window.__perf = m
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (m.lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) m.cls += e.value })).observe({ type: 'layout-shift', buffered: true })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name === 'first-contentful-paint') m.fcp = e.startTime })).observe({ type: 'paint', buffered: true })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => m.long.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true })
  const seen = () => {
    if (m.hydrated === null && document.querySelector('[data-hydrated]')) m.hydrated = performance.now()
  }
  new MutationObserver(seen).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-hydrated'], childList: true })
}

async function measure(browser, path) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  await page.addInitScript(INIT)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const res = new Map()
  const inflight = new Set()
  let lastNet = Date.now()
  cdp.on('Network.requestWillBeSent', (e) => {
    inflight.add(e.requestId)
    lastNet = Date.now()
  })
  cdp.on('Network.responseReceived', (e) => res.set(e.requestId, { url: e.response.url, type: e.type }))
  const sizes = []
  cdp.on('Network.loadingFinished', (e) => {
    inflight.delete(e.requestId)
    lastNet = Date.now()
    const r = res.get(e.requestId)
    if (r) sizes.push({ ...r, transfer: e.encodedDataLength })
  })
  cdp.on('Network.loadingFailed', (e) => {
    inflight.delete(e.requestId)
    lastNet = Date.now()
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('requestfailed', (r) => errors.push(`failed ${new URL(r.url()).pathname} ${r.failure()?.errorText}`))
  await page.goto(BASE + path, { waitUntil: 'load', timeout: 120_000 })
  // Wait for a quiet window: no request for 2 s and no long task for 3 s (up to 30 s).
  const start = Date.now()
  for (;;) {
    await page.waitForTimeout(500)
    const quiet = await page.evaluate(() => {
      const last = window.__perf.long.at(-1)
      const end = last ? last[0] + last[1] : 0
      return performance.now() - end > 3000
    })
    if ((quiet && inflight.size === 0 && Date.now() - lastNet > 2000) || Date.now() - start > 30_000) break
  }
  if (errors.length) console.error(`  ${path}: page errors: ${errors.slice(0, 3).join(' | ')}`)
  const out = await page.evaluate(() => {
    const m = window.__perf
    const nav = performance.getEntriesByType('navigation')[0]
    const scripts = performance.getEntriesByType('resource').filter((r) => r.initiatorType === 'script' || /\.js(\?|$)/.test(r.name))
    const after = m.long.filter(([s]) => s >= m.fcp)
    const tbt = after.reduce((t, [, d]) => t + Math.max(0, d - 50), 0)
    // Blocking time until the page is usable (load, or the island's hydration if later); the rest is idle-time work (analytics, error SDK, link prefetch).
    const usable = Math.max(nav.loadEventEnd, m.hydrated ?? 0)
    const tbtUsable = after.filter(([s]) => s < usable).reduce((t, [, d]) => t + Math.max(0, d - 50), 0)
    const lastLong = m.long.at(-1)
    const tti = Math.max(m.fcp, nav.domContentLoadedEventEnd, lastLong ? lastLong[0] + lastLong[1] : 0)
    return {
      htmlDecoded: nav.decodedBodySize,
      jsDecoded: scripts.reduce((t, r) => t + r.decodedBodySize, 0),
      // Scripts that finished before the load event: what the page needs to become interactive.
      jsCriticalDecoded: scripts.filter((r) => r.responseEnd <= nav.loadEventStart).reduce((t, r) => t + r.decodedBodySize, 0),
      jsCriticalTransfer: scripts.filter((r) => r.responseEnd <= nav.loadEventStart).reduce((t, r) => t + r.transferSize, 0),
      jsFiles: scripts.map((r) => new URL(r.name).pathname),
      fcp: m.fcp, lcp: m.lcp, cls: m.cls, tbt, tbtUsable, tti, hydrated: m.hydrated, load: nav.loadEventEnd,
    }
  })
  const htmlTransfer = sizes.filter((s) => s.type === 'Document').reduce((t, s) => t + s.transfer, 0)
  const jsTransfer = sizes.filter((s) => s.type === 'Script').reduce((t, s) => t + s.transfer, 0)
  const imgTransfer = sizes.filter((s) => s.type === 'Image').reduce((t, s) => t + s.transfer, 0)
  const fontTransfer = sizes.filter((s) => s.type === 'Font').reduce((t, s) => t + s.transfer, 0)
  const images = sizes.filter((s) => s.type === 'Image').map((s) => `${new URL(s.url).pathname}${new URL(s.url).search} ${s.transfer}`)
  await context.close()
  return { ...out, htmlTransfer, jsTransfer, imgTransfer, fontTransfer, images }
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

async function waitFor(url) {
  const deadline = Date.now() + 90_000
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).ok) return
    } catch {}
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`server at ${url} did not start`)
}

async function main() {
  let server = null
  if (!process.env.PERF_BASE_URL) {
    // A server left on the port would serve another build's HTML: refuse rather than measure it.
    const busy = await fetch(`${BASE}/api/health`).then(() => true, () => false)
    if (busy) throw new Error(`something already answers on ${BASE}; stop it or set PERF_PORT`)
    server = spawn('npx', ['next', 'start', '-p', String(PORT)], { stdio: 'ignore', detached: true, env: { ...process.env, NODE_ENV: 'production' } })
    await waitFor(`${BASE}/api/health`)
  }
  const browser = await chromium.launch()
  const results = {}
  try {
    for (const [name, path] of ROUTES) {
      if (ONLY && !name.includes(ONLY)) continue
      const runs = []
      for (let i = 0; i < RUNS; i++) runs.push(await measure(browser, path))
      const pick = (k) => median(runs.map((r) => r[k] ?? 0))
      results[name] = {
        path,
        jsTransfer: pick('jsTransfer'), jsDecoded: pick('jsDecoded'), jsCriticalTransfer: pick('jsCriticalTransfer'), jsCriticalDecoded: pick('jsCriticalDecoded'), htmlTransfer: pick('htmlTransfer'), htmlDecoded: pick('htmlDecoded'),
        imgTransfer: pick('imgTransfer'), fontTransfer: pick('fontTransfer'),
        fcp: pick('fcp'), lcp: pick('lcp'), tbt: pick('tbt'), tbtUsable: pick('tbtUsable'), load: pick('load'), tti: pick('tti'), hydrated: runs[0].hydrated === null ? null : pick('hydrated'), cls: pick('cls'),
        jsFiles: runs[0].jsFiles, images: runs[0].images,
      }
    }
  } finally {
    await browser.close()
    // Own process group: stops npx and the next-server it started.
    if (server) {
      try {
        process.kill(-server.pid, 'SIGTERM')
      } catch {}
    }
  }
  const kb = (n) => (n / 1024).toFixed(0)
  const ms = (n) => (n === null ? '-' : String(Math.round(n)))
  console.log('| Route | JS by load KB (transfer / parsed) | All JS KB (transfer / parsed) | HTML KB (transfer / raw) | Img KB | FCP | LCP | Load | TBT to usable | TBT all | TTI (last long task) | Hydrated | CLS |')
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const [name, r] of Object.entries(results)) {
    console.log(`| ${name} | ${kb(r.jsCriticalTransfer)} / ${kb(r.jsCriticalDecoded)} | ${kb(r.jsTransfer)} / ${kb(r.jsDecoded)} | ${kb(r.htmlTransfer)} / ${kb(r.htmlDecoded)} | ${kb(r.imgTransfer)} | ${ms(r.fcp)} | ${ms(r.lcp)} | ${ms(r.load)} | ${ms(r.tbtUsable)} | ${ms(r.tbt)} | ${ms(r.tti)} | ${ms(r.hydrated)} | ${r.cls.toFixed(3)} |`)
  }
  if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(results, null, 2))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
