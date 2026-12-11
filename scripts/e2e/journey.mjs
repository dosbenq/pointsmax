#!/usr/bin/env node
// End-to-end smoke of the main journey in a real browser, against the built
// app (`npm run build` first):
//
//   home: empty; tap a card; type points; see miles; add a second card;
//     open a row; switch to an announced change; copy the share link
//   share link: opens in a fresh browser with the same figures; Make it mine;
//     an old /wallet?w= link with goals and material still opens
//   card page: points fill the "You get" column
//   programme page: a target fills "Points needed"; wallet cards first
//   old URLs: each redirects permanently; /kit is gone
//
// Every page is also watched for uncaught errors, console errors and
// Content-Security-Policy violations. At a phone width and a desktop width.
//
//   npm run e2e                     (starts `next start` on E2E_PORT, default 4030)
//   E2E_BASE_URL=https://... npm run e2e   (against a running site; read-only)
//
// Needs Playwright with Chromium, which is not a project dependency (resolved
// from NODE_PATH or a global install), so CI does not run it.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  console.error('Playwright is not installed. Install it globally (npm i -g playwright && npx playwright install chromium) or set NODE_PATH.')
  process.exit(1)
}

const PORT = Number(process.env.E2E_PORT ?? 4030)
const BASE = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`
const failures = []
const log = (msg) => console.log(msg)

function check(ok, message) {
  if (!ok) failures.push(message)
  return ok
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

/** A page that records errors, console errors and CSP violations. */
async function watched(context, label) {
  const page = await context.newPage()
  const problems = []
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`))
  })
  page.on('pageerror', (e) => problems.push(`uncaught: ${e.message}`))
  page.on('console', (m) => {
    // Requests to analytics and error-report hosts fail offline; they are not the site's errors.
    if (m.type() === 'error' && !/ingest|sentry|Failed to load resource/i.test(m.text())) problems.push(`console: ${m.text().slice(0, 200)}`)
  })
  page.done = () => check(problems.length === 0, `${label}: ${problems.slice(0, 3).join(' | ')}`)
  return page
}

async function hydrated(page) {
  await page.waitForLoadState('load')
  // Islands mark themselves once the browser state is read.
  await page.waitForSelector('[data-hydrated]', { timeout: 15_000 }).catch(() => undefined)
}

const walletOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('pm.wallet') ?? 'null'))

async function journey(browser, { width, height, label }) {
  const context = await browser.newContext({ viewport: { width, height } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  const step = async (name, fn) => {
    try {
      await fn()
      log(`  ok   ${label} ${name}`)
    } catch (e) {
      check(false, `${label} ${name}: ${e.message.split('\n')[0]}`)
      log(`  FAIL ${label} ${name}`)
    }
  }
  const rows = (page) => page.locator('.wl-row')

  // Home: empty, one tap, one number, the miles.
  const home = await watched(context, `${label} /`)
  let shareLink = ''
  await step('home: an empty wallet offers common cards and an example', async () => {
    await home.goto(`${BASE}/`)
    await hydrated(home)
    await home.getByRole('heading', { level: 1, name: /points can go/ }).waitFor()
    await home.getByRole('button', { name: 'Try an example' }).waitFor()
    check(await rows(home).count() === 0, `${label}: results shown on an empty wallet`)
  })
  await step('home: tap a card, type points, see miles', async () => {
    await home.getByRole('button', { name: /Axis Atlas/ }).first().click()
    const field = home.getByLabel('EDGE Miles')
    await field.waitFor()
    check(await field.evaluate((el) => el === document.activeElement), `${label}: the new card's points field did not take the focus`)
    await home.keyboard.type('100000')
    check((await field.inputValue()) === '1,00,000', `${label}: points not grouped the Indian way`)
    await rows(home).first().waitFor({ timeout: 5000 })
    const aeroplan = rows(home).filter({ hasText: 'Air Canada Aeroplan' })
    check((await aeroplan.locator('.wl-row__num').textContent())?.trim() === '60,000', `${label}: Atlas 1,00,000 to Aeroplan is not 60,000`)
  })
  await step('home: a second card adds to the figures', async () => {
    await home.getByRole('button', { name: 'Add a card' }).click()
    const dialog = home.getByRole('dialog')
    await dialog.getByLabel('Search cards').fill('Infinia')
    await dialog.getByRole('button', { name: /^HDFC Infinia/ }).click()
    await dialog.waitFor({ state: 'hidden' })
    await home.getByLabel('Reward Points').fill('150000')
    const aeroplan = rows(home).filter({ hasText: 'Air Canada Aeroplan' })
    await home.waitForFunction(() => [...document.querySelectorAll('.wl-row')].find((r) => r.textContent.includes('Air Canada Aeroplan'))?.querySelector('.wl-row__num')?.textContent.trim() === '1,35,000', null, { timeout: 5000 })
    check((await aeroplan.locator('.wl-row__meta').textContent()).includes('HDFC Infinia'), `${label}: combined row does not name both cards`)
    const saved = await walletOf(home)
    check(saved?.cards?.length === 2, `${label}: wallet not saved with two cards`)
  })
  await step('home: a row opens in place and says what limited it', async () => {
    const head = rows(home).filter({ hasText: 'Air Canada Aeroplan' }).getByRole('button').first()
    await head.focus()
    await home.keyboard.press('Enter')
    check((await head.getAttribute('aria-expanded')) === 'true', `${label}: row did not open`)
    await home.getByText('Only 30,000 of your 1,00,000 EDGE Miles can go to Group A partners this year.').waitFor()
  })
  await step('home: the change switch recalculates', async () => {
    await home.getByRole('button', { name: /^From 1 Jan/ }).click()
    await home.waitForFunction(() => [...document.querySelectorAll('.wl-row')].find((r) => r.textContent.includes('Air Canada Aeroplan'))?.querySelector('.wl-row__num')?.textContent.trim() === '90,000', null, { timeout: 5000 })
    await home.getByRole('button', { name: 'Today' }).click()
  })
  await step('home: copy the share link', async () => {
    await home.getByRole('button', { name: 'Copy link' }).click()
    await home.getByText(/Link copied|Copy this link/).waitFor()
    shareLink = await home.evaluate(() => navigator.clipboard.readText()).catch(() => '')
    if (!shareLink) shareLink = await home.getByLabel('Share link').inputValue()
    check(/\/\?w=1~axis-atlas\.100000_hdfc-infinia\.150000$/.test(shareLink), `${label}: share link ${shareLink}`)
  })
  home.done()

  // The share link in a fresh browser.
  const fresh = await browser.newContext({ viewport: { width, height } })
  const shared = await watched(fresh, `${label} shared`)
  await step('share link: opens in a fresh browser with the same figures', async () => {
    await shared.goto(shareLink.replace(/^https?:\/\/[^/]+/, BASE))
    await hydrated(shared)
    await shared.getByText('This is a wallet someone shared with you.').waitFor()
    await shared.waitForFunction(() => [...document.querySelectorAll('.wl-row')].find((r) => r.textContent.includes('Air Canada Aeroplan'))?.querySelector('.wl-row__num')?.textContent.trim() === '1,35,000', null, { timeout: 5000 })
    await shared.getByRole('button', { name: 'Make it mine' }).click()
    check((await walletOf(shared))?.cards?.length === 2, `${label}: Make it mine did not save the wallet`)
    check(!shared.url().includes('w='), `${label}: the share query stayed after Make it mine`)
  })
  await step('old share link: /wallet?w= with goals and material still opens', async () => {
    await shared.evaluate(() => localStorage.clear())
    await shared.goto(`${BASE}/wallet?w=1~axis-atlas.100000~g:singapore-krisflyer.80000~m:marble-stand`)
    await hydrated(shared)
    check(new URL(shared.url()).pathname === '/', `${label}: /wallet did not redirect home`)
    await shared.getByText('This is a wallet someone shared with you.').waitFor()
    await rows(shared).first().waitFor()
  })
  shared.done()
  await fresh.close()

  // Card page: points fill "You get".
  const card = await watched(context, `${label} card`)
  await step('card page: points fill the You get column', async () => {
    await card.goto(`${BASE}/cards/axis-atlas`)
    await hydrated(card)
    await card.getByLabel('Your EDGE Miles').fill('100000')
    const row = card.locator('tr', { hasText: 'Air Canada Aeroplan' })
    await card.waitForFunction(() => [...document.querySelectorAll('tr')].find((r) => r.textContent.includes('Air Canada Aeroplan'))?.lastElementChild?.textContent.includes('60,000'), null, { timeout: 5000 })
    check(await row.count() === 1, `${label}: no Aeroplan row`)
  })
  card.done()

  // Programme page: a target fills "Points needed"; wallet cards first.
  const prog = await watched(context, `${label} programme`)
  await step('programme page: a target fills Points needed, wallet cards first', async () => {
    await prog.goto(`${BASE}/programs/air-canada-aeroplan`)
    await hydrated(prog)
    await prog.getByLabel('I need').fill('20000')
    await prog.waitForFunction(() => document.querySelector('tbody tr td:last-child')?.textContent.match(/\d/), null, { timeout: 5000 })
    const first = await prog.locator('tbody tr').first().textContent()
    check(/Axis Atlas|HDFC Infinia/.test(first) && first.includes('In your wallet'), `${label}: wallet cards are not first`)
  })
  prog.done()

  // Old URLs.
  await step('old URLs redirect', async () => {
    for (const [from, to] of [['/compare', '/cards'], ['/banks', '/cards'], ['/banks/axis', '/cards?bank=axis'], ['/changes', '/cards'], ['/guides', '/'], ['/guides/which-axis-card', '/']]) {
      const res = await fetch(`${BASE}${from}`, { redirect: 'manual' })
      const loc = new URL(res.headers.get('location') ?? '', BASE)
      check(res.status === 308 && loc.pathname + loc.search === to, `${label}: ${from} -> ${res.status} ${loc.pathname}${loc.search}`)
    }
    const kit = await fetch(`${BASE}/kit`)
    check(kit.status === 404, `${label}: /kit answers ${kit.status}`)
  })
  await context.close()
}

async function main() {
  let server = null
  if (!process.env.E2E_BASE_URL) {
    const busy = await fetch(`${BASE}/api/health`).then(() => true, () => false)
    if (busy) throw new Error(`something already answers on ${BASE}; stop it or set E2E_PORT`)
    server = spawn('npx', ['next', 'start', '-p', String(PORT)], { stdio: 'ignore', detached: true })
    await waitFor(`${BASE}/api/health`)
  }
  const browser = await chromium.launch()
  try {
    for (const vp of [{ width: 390, height: 844, label: 'phone' }, { width: 1280, height: 900, label: 'desktop' }]) await journey(browser, vp)
  } finally {
    await browser.close()
    if (server) {
      try {
        process.kill(-server.pid, 'SIGTERM')
      } catch {}
    }
  }
  if (failures.length) {
    console.error(`\nEnd-to-end journey failed (${failures.length}):`)
    for (const f of failures) console.error(`- ${f}`)
    process.exitCode = 1
  } else console.log('\nEnd-to-end journey passed at phone and desktop widths.')
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
