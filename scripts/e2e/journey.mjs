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
//   compare: from empty with the picker, from a URL, with three cards
//   changes: an Atlas wallet sees Atlas first; a new reader soonest first
//   search: "/" and the header control find a card, a programme, a bank, a guide
//   banks and guides: the explanation, the live reach table
//   old URLs: /wallet redirects; the restored pages answer; /kit is gone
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
    const row = card.locator('.cp-table tr', { hasText: 'Air Canada Aeroplan' })
    await card.waitForFunction(() => [...document.querySelectorAll('.cp-table tr')].find((r) => r.textContent.includes('Air Canada Aeroplan'))?.lastElementChild?.textContent.includes('60,000'), null, { timeout: 5000 })
    check(await row.count() === 1, `${label}: no Aeroplan row`)
  })
  // Card review: a monthly spend fills the yearly picture (24,000 EDGE Miles + 5,000 from milestones at Rs 1 lakh).
  await step('card review: a monthly spend fills the year', async () => {
    const field = card.getByLabel('Your spend a month, in rupees')
    await field.fill('')
    await field.pressSequentially('100000')
    await card.waitForFunction(() => document.querySelector('.cr-year__total')?.textContent.includes('29,000'), null, { timeout: 5000 })
    await field.fill('300000')
    await card.waitForFunction(() => document.querySelector('.cr-year__total')?.textContent.includes('82,000'), null, { timeout: 5000 })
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

  // Compare: from empty, by picking; from a URL; with three cards.
  const cmp = await watched(context, `${label} compare`)
  await step('compare: from the start, pick a card, take a suggested rival, change the spend', async () => {
    await cmp.goto(`${BASE}/compare`)
    await hydrated(cmp)
    await cmp.getByRole('button', { name: 'Pick two or three cards' }).click()
    const dialog = cmp.getByRole('dialog')
    await dialog.getByLabel('Search cards').fill('Infinia')
    await dialog.getByRole('button', { name: /^HDFC Infinia/ }).click()
    await dialog.waitFor({ state: 'hidden' })
    await cmp.getByRole('link', { name: /^Axis Magnus/ }).click()
    check(new URL(cmp.url()).search === '?cards=hdfc-infinia,axis-magnus', `${label}: compare URL is ${cmp.url()}`)
    await cmp.getByRole('heading', { name: 'HDFC Infinia comes out ahead' }).waitFor()
    await cmp.getByLabel('Your spend a month, in rupees').fill('50000')
    await cmp.waitForFunction(() => new URLSearchParams(location.search).get('spend') === '50000' && !document.querySelector('.cx-verdict')?.textContent.includes('costs nothing'), null, { timeout: 5000 })
  })
  await step('compare: a match-up from the start, and a shared link with three cards', async () => {
    await cmp.goto(`${BASE}/compare`)
    await hydrated(cmp)
    await cmp.getByRole('link', { name: /HDFC Infinia vs Axis Magnus/ }).click()
    check(new URL(cmp.url()).search === '?cards=hdfc-infinia,axis-magnus', `${label}: match-up URL is ${cmp.url()}`)
    await cmp.goto(`${BASE}/compare?cards=axis-atlas,hdfc-infinia,sbi-card-miles-elite`)
    await hydrated(cmp)
    await cmp.getByText(/Axis Atlas is closed to new applicants\./).waitFor()
    check(await cmp.locator('.cx-pin__card').count() === 3, `${label}: three cards are not pinned`)
    await cmp.getByRole('button', { name: /^Every programme, card by card/ }).click()
    check(await cmp.locator('.cx-table thead th').count() === 4, `${label}: three-card table does not have four columns`)
    await cmp.getByRole('button', { name: 'Remove HDFC Infinia / Infinia Metal Edition' }).click()
    check(new URL(cmp.url()).search === '?cards=axis-atlas,sbi-card-miles-elite', `${label}: removing a card left ${cmp.url()}`)
  })
  cmp.done()

  // Changes: the wallet (Atlas and Infinia, from the home journey) puts Atlas's changes first.
  const ch = await watched(context, `${label} changes`)
  await step('changes: a wallet holding Axis Atlas sees its changes first', async () => {
    await ch.goto(`${BASE}/changes`)
    await hydrated(ch)
    const ids = await ch.locator('.ch-item').evaluateAll((els) => els.map((e) => e.id))
    check(ids[0] === 'axis-atlas-2027-01-01-transfer' && ids[1] === 'axis-atlas-2027-07-01-fee', `${label}: changes order for an Atlas wallet: ${ids.slice(0, 3).join(', ')}`)
    await ch.getByLabel('Points on the card').fill('100000')
    const row = ch.locator('#axis-atlas-2027-01-01-transfer tr', { hasText: 'KrisFlyer' })
    await row.getByText('15,000').waitFor({ timeout: 5000 })
    check((await row.textContent()).includes('60,000'), `${label}: Atlas KrisFlyer before is not 60,000`)
  })
  ch.done()
  const fresh2 = await browser.newContext({ viewport: { width, height } })
  const chNew = await watched(fresh2, `${label} changes (new reader)`)
  await step('changes: a new reader sees them soonest first', async () => {
    await chNew.goto(`${BASE}/changes`)
    await hydrated(chNew)
    const ids = await chNew.locator('.ch-item').evaluateAll((els) => els.map((e) => e.id))
    check(ids[1] === 'axis-magnus-for-burgundy-2027-01-01-transfer', `${label}: default changes order: ${ids.slice(0, 3).join(', ')}`)
  })
  chNew.done()

  // Search: "/" and the header control; a card, a programme, a bank and a guide.
  const sr = await watched(fresh2, `${label} search`)
  await step('search: finds a card, a programme, a bank and a guide', async () => {
    for (const [how, q, path] of [['key', 'atlas', '/cards/axis-atlas'], ['click', 'krisflyer', '/programs/singapore-krisflyer'], ['key', 'hdfc bank', '/banks/hdfc'], ['click', 'before you transfer', '/guides/before-you-transfer']]) {
      await sr.goto(`${BASE}/guides`)
      await hydrated(sr)
      if (how === 'key') {
        await sr.locator('body').click({ position: { x: 5, y: 300 } })
        await sr.keyboard.press('/')
      } else await sr.getByRole('button', { name: 'Search' }).click()
      const field = sr.getByRole('combobox')
      await field.waitFor()
      await field.fill(q)
      await sr.keyboard.press('Enter')
      await sr.waitForURL(`${BASE}${path}`, { timeout: 8000 })
    }
  })
  sr.done()

  // Banks and guides.
  const bg = await watched(fresh2, `${label} banks and guides`)
  await step('bank and guide pages: the explanation, the cards, a live table', async () => {
    await bg.goto(`${BASE}/banks/axis`)
    await bg.getByRole('heading', { name: 'How Axis transfers work' }).waitFor()
    await bg.getByText('Partners sit in two groups').waitFor()
    await bg.goto(`${BASE}/guides/cards-that-transfer-to-krisflyer`)
    await hydrated(bg)
    const field = bg.getByLabel('I need')
    check((await field.inputValue()) === '50,000', `${label}: the guide's example target is ${await field.inputValue()}`)
    await field.fill('20000')
    await bg.waitForFunction(() => document.querySelector('.gd-table tbody tr td:last-child')?.textContent.match(/\d/), null, { timeout: 5000 })
  })
  bg.done()
  await fresh2.close()

  // Old URLs.
  await step('old URLs redirect, restored pages answer', async () => {
    const res = await fetch(`${BASE}/wallet?w=1~axis-atlas`, { redirect: 'manual' })
    const loc = new URL(res.headers.get('location') ?? '', BASE)
    check(res.status === 308 && loc.pathname + loc.search === '/?w=1~axis-atlas', `${label}: /wallet -> ${res.status} ${loc.pathname}${loc.search}`)
    for (const path of ['/compare', '/changes', '/banks', '/banks/axis', '/guides', '/guides/which-axis-card']) {
      const r = await fetch(`${BASE}${path}`, { redirect: 'manual' })
      check(r.status === 200, `${label}: ${path} answers ${r.status}`)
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
