#!/usr/bin/env node
// Automated accessibility audit of every route type at a phone and a desktop
// width, against the built app (`npm run build` first):
//
//   npm run a11y                         # prints a summary; exits 1 on serious or critical issues
//   npm run a11y -- --json /tmp/a11y.json
//
// Per page: axe-core (WCAG 2.1 A and AA plus best practices: roles, names,
// contrast on Paper and Night, landmarks, heading order, ARIA), and checks axe
// does not make: the first 25 Tab stops each show a visible focus indicator
// and never land on a hidden element; nothing keeps animating with
// prefers-reduced-motion; pages whose results change carry a live region; one
// <main>. Needs Playwright with Chromium (not a project dependency; resolved
// from NODE_PATH or a global install). axe-core is a dev dependency.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  console.error('Playwright is not installed. Install it globally (npm i -g playwright && npx playwright install chromium) or set NODE_PATH.')
  process.exit(1)
}
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')

const args = process.argv.slice(2)
const JSON_OUT = args.includes('--json') ? args[args.indexOf('--json') + 1] : null
// --part 2/3 audits every third route from the second, so parts can run side by side (each with its own A11Y_PORT or one A11Y_BASE_URL).
const [PART, PARTS] = args.includes('--part') ? args[args.indexOf('--part') + 1].split('/').map(Number) : [1, 1]
const PORT = Number(process.env.A11Y_PORT ?? 4050)
const BASE = process.env.A11Y_BASE_URL ?? `http://127.0.0.1:${PORT}`

const ROUTES = [
  ['home', '/', {}],
  ['wallet (empty)', '/wallet', {}],
  ['wallet (shared)', '/wallet?w=1~hdfc-infinia.150000_axis-atlas.100000', { live: true }],
  ['wallet (own, a card in hand)', '/wallet', { live: true, wallet: { v: 1, cards: [{ card: 'hdfc-infinia', balance: 150000 }, { card: 'axis-atlas', balance: 80000 }, { card: 'axis-magnus', balance: null }], when: 'today' }, pick: true }],
  ['cards index', '/cards', {}],
  ['card', '/cards/axis-atlas', { live: true }],
  ['programmes index', '/programs', {}],
  ['programme', '/programs/singapore-krisflyer', { live: true }],
  ['compare (empty)', '/compare', {}],
  ['compare (three cards)', '/compare?cards=axis-atlas,hdfc-infinia,sbi-card-miles-elite', { live: true }],
  ['news', '/news', { open: true }],
  ['banks index', '/banks', {}],
  ['bank', '/banks/axis', {}],
  ['search dialog (open, typed)', '/cards', { search: 'axis' }],
  ['money', '/money', {}],
  ['money (example)', '/money?example=1', { live: true }],
  ['portfolio', '/money/portfolio', {}],
  ['portfolio (example)', '/money/portfolio?example=1', { live: true }],
  ['spending (example)', '/money/spending?example=1', { live: true }],
  ['travel', '/money/travel', {}],
  ['travel (example)', '/money/travel?example=1', { live: true }],
  ['net worth (example)', '/money/worth?example=1', { live: true }],
  ['calculators', '/money/calculators', {}],
  ['calculators (example)', '/money/calculators?example=1&plan=nps', { live: true }],
  ['home loan (example)', '/money/calculators?example=1&plan=loan', { live: true }],
  ['stop working (example)', '/money/calculators?example=1&plan=retire', { live: true }],
  ['cards and money', '/money/cards', {}],
  ['US money', '/us/money', {}],
  ['US money (example)', '/us/money?example=1', { live: true }],
  ['US portfolio (example)', '/us/money/portfolio?example=1', { live: true }],
  ['US spending (example)', '/us/money/spending?example=1', { live: true }],
  ['US travel (example)', '/us/money/travel?example=1', { live: true }],
  ['US net worth (example)', '/us/money/worth?example=1', { live: true }],
  ['US calculators (example)', '/us/money/calculators?example=1&plan=k401', { live: true }],
  ['US mortgage (example)', '/us/money/calculators?example=1&plan=loan', { live: true }],
  ['US stop working (example)', '/us/money/calculators?example=1&plan=retire', { live: true }],
  ['US cards and money', '/us/money/cards', {}],
  // --- map (travel map lane) ---
  ['map', '/map', { live: true }],
  ['map (shared, a place open)', '/map?m=1~h:BOM~b:DXB.SIN.LON~w:TYO.DPS', { live: true, open: 'TYO' }],
  // --- end map ---
  ['how we check', '/how-we-check', {}],
  ['privacy', '/privacy', {}],
  ['404', '/not-a-real-page', {}],
]
const WIDTHS = [{ width: 390, height: 844, label: 'phone' }, { width: 1280, height: 900, label: 'desktop' }]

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

async function audit(browser, path, vp, opts) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  if (opts.wallet) await page.addInitScript((w) => localStorage.setItem('pm.wallet', w), JSON.stringify(opts.wallet))
  await page.goto(BASE + path, { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  if (opts.pick) {
    await page.locator('.wo-card').first().click()
    await page.waitForTimeout(400)
  }
  if (opts.open === true) {
    await page.locator('.nw-ba__toggle').first().click()
    await page.waitForTimeout(300)
  }
  if (opts.search) {
    await page.keyboard.press('/')
    await page.locator('#sr-q').fill(opts.search)
    await page.waitForTimeout(300)
  }
  // --- map (travel map lane): open a place so the card is audited too ---
  if (typeof opts.open === 'string') {
    await page.locator(`[data-open="${opts.open}"]`).click()
    await page.waitForTimeout(300)
  }
  // --- end map ---
  await page.addScriptTag({ content: AXE })
  const axe = await page.evaluate(async () => {
    const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }, resultTypes: ['violations'] })
    return r.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.slice(0, 6).map((n) => ({ target: n.target.join(' '), summary: (n.failureSummary ?? '').split('\n').slice(1, 2).join(' ').trim().slice(0, 220) })),
      count: v.nodes.length,
    }))
  })

  const extra = await page.evaluate(({ live }) => {
    const out = []
    const mains = document.querySelectorAll('main')
    if (mains.length !== 1) out.push({ id: 'one-main', target: 'main', detail: `${mains.length} <main> elements` })
    if (live && !document.querySelector('[aria-live], [role="status"], [role="alert"], output')) out.push({ id: 'live-region', target: 'body', detail: 'results change on this page but no live region exists' })
    // Reduced motion: nothing should still be running a visible animation.
    const running = document.getAnimations().filter((a) => a.playState === 'running' && Number(a.effect?.getTiming().duration ?? 0) > 0 && a.effect?.getTiming().iterations === Infinity)
    for (const a of running.slice(0, 5)) {
      const el = a.effect?.target
      out.push({ id: 'reduced-motion', target: el ? (el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`) : 'unknown', detail: `an endless animation (${a.animationName ?? a.constructor.name}) runs with prefers-reduced-motion: reduce` })
    }
    return out
  }, opts)

  // Focus: tab through the first stops; each must be visible and show an indicator.
  const focus = []
  if (!opts.search) await page.mouse.click(1, 1).catch(() => undefined)
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab')
    const f = await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body) return null
      const label = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.classList.length ? `.${[...el.classList].slice(0, 2).join('.')}` : ''}`
      const name = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40)
      // The indicator may sit on the element, a wrapper (:focus-within) or the label of a visually hidden control.
      const near = [el, el.parentElement, el.parentElement?.parentElement, el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null, el.nextElementSibling].filter(Boolean)
      const look = () => near.map((n) => { const s = getComputedStyle(n); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} | ${s.boxShadow} | ${s.borderColor} | ${s.backgroundColor}` })
      const focused = look()
      el.blur()
      const blurred = look()
      el.focus({ preventScroll: true })
      const ring = focused.some((v, i) => v !== blurred[i])
      const shown = near.some((n) => { const r = n.getBoundingClientRect(); const s = getComputedStyle(n); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && Number(s.opacity) > 0 })
      return { label, name, ring, hidden: !shown }
    })
    if (!f) break
    if (f.hidden) focus.push({ id: 'focus-hidden', target: f.label, detail: `Tab stop ${i + 1} ("${f.name}") is not visible` })
    else if (!f.ring) focus.push({ id: 'focus-indicator', target: f.label, detail: `Tab stop ${i + 1} ("${f.name}") shows no outline or ring` })
  }
  await context.close()
  return { axe, extra: [...extra, ...focus] }
}

async function main() {
  let server = null
  if (!process.env.A11Y_BASE_URL) {
    const busy = await fetch(`${BASE}/api/health`).then(() => true, () => false)
    if (busy) throw new Error(`something already answers on ${BASE}; stop it or set A11Y_PORT`)
    server = spawn('npx', ['next', 'start', '-p', String(PORT)], { stdio: 'ignore', detached: true })
    await waitFor(`${BASE}/api/health`)
  }
  const browser = await chromium.launch()
  const results = []
  try {
    for (const [name, path, opts] of ROUTES.filter((_, i) => i % PARTS === PART - 1)) {
      for (const vp of WIDTHS) results.push({ name, path, width: vp.label, ...(await audit(browser, path, vp, opts)) })
    }
  } finally {
    await browser.close()
    if (server) {
      try {
        process.kill(-server.pid, 'SIGTERM')
      } catch {}
    }
  }
  let serious = 0
  for (const r of results) {
    const lines = [...r.axe.map((v) => `  [${v.impact}] ${v.id} x${v.count}: ${v.help} (${v.nodes[0]?.target})`), ...r.extra.map((e) => `  [check] ${e.id}: ${e.detail} (${e.target})`)]
    serious += r.axe.filter((v) => v.impact === 'serious' || v.impact === 'critical').length
    console.log(`${r.name} (${r.width}) ${r.path}: ${lines.length ? '' : 'clean'}`)
    for (const l of lines) console.log(l)
  }
  if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(results, null, 2))
  console.log(`\n${serious} serious or critical axe findings across ${results.length} page views.`)
  if (serious) process.exitCode = 1
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
