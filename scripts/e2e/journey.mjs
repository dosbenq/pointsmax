#!/usr/bin/env node
// End-to-end smoke of the main journey in a real browser, against the built
// app (`npm run build` first):
//
//   home: change the balance and the card, add the card to the wallet
//   wallet: the card is there; add a goal; read the share link
//   share link: opens read-only in a fresh browser with the same cards and goal
//   card page: a balance drives the allocation within the caps
//   programme page: a target ranks the cards that reach it
//   compare: two cards side by side from the URL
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
  const step = async (name, fn) => {
    try {
      await fn()
      log(`  ok   ${label} ${name}`)
    } catch (e) {
      check(false, `${label} ${name}: ${e.message.split('\n')[0]}`)
      log(`  FAIL ${label} ${name}`)
    }
  }

  // Home: balance, card, add to wallet.
  const home = await watched(context, `${label} /`)
  await step('home: balance and card change the answer', async () => {
    await home.goto(`${BASE}/`)
    await hydrated(home)
    const points = home.getByLabel(/^Points on the card/)
    await points.fill('50000')
    await points.press('Enter')
    await home.waitForURL(/points=50000/, { timeout: 5000 })
    await home.getByRole('button', { name: /change card/ }).first().click()
    const dialog = home.getByRole('dialog')
    await dialog.getByLabel('Search cards').fill('Infinia')
    await dialog.getByRole('button', { name: /Infinia/ }).first().click()
    await home.waitForURL(/card=hdfc-infinia/, { timeout: 5000 })
    await home.getByRole('heading', { name: /destinations?/ }).first().waitFor()
  })
  await step('home: add the card to the wallet', async () => {
    // On a phone the boarding pass opens in a sheet from the answer; on a desktop it sits beside the board.
    const add = home.getByRole('button', { name: /^Add to wallet: / }).locator('visible=true')
    if ((await add.count()) === 0) await home.getByRole('button', { name: /open the boarding pass/ }).first().click()
    await add.first().click()
    const w = await walletOf(home)
    if (!w?.cards?.some((c) => c.card === 'hdfc-infinia')) throw new Error(`wallet holds ${JSON.stringify(w?.cards)}`)
  })
  home.done()

  // Wallet: the card, a goal, the share link.
  const wallet = await watched(context, `${label} /wallet`)
  let share = ''
  await step('wallet: holds the card; a goal is added', async () => {
    await wallet.goto(`${BASE}/wallet`)
    await hydrated(wallet)
    await wallet.getByText(/Infinia/).first().waitFor()
    await wallet.getByRole('combobox', { name: 'Programme' }).first().selectOption('singapore-krisflyer')
    await wallet.getByLabel(/^How many/).first().fill('80000')
    await wallet.getByRole('button', { name: 'Add goal' }).click()
    const w = await walletOf(wallet)
    if (!w?.goals?.some((g) => g.programme === 'singapore-krisflyer' && g.target === 80000)) throw new Error(`goals ${JSON.stringify(w?.goals)}`)
  })
  await step('wallet: share link carries the cards and the goal', async () => {
    share = await wallet.getByLabel('Share link').first().inputValue()
    const url = new URL(share)
    const w = url.searchParams.get('w') ?? ''
    if (url.pathname !== '/wallet' || !w.includes('hdfc-infinia') || !w.includes('g:singapore-krisflyer.80000')) throw new Error(`share link ${share}`)
  })
  wallet.done()

  // The share link in a fresh browser: read-only, same cards and goal, nothing saved.
  await step('share link: round trip in a fresh browser', async () => {
    const other = await browser.newContext({ viewport: { width, height } })
    const page = await watched(other, `${label} shared wallet`)
    const url = new URL(share)
    await page.goto(`${BASE}${url.pathname}${url.search}`)
    await hydrated(page)
    await page.getByText(/Infinia/).first().waitFor()
    await page.getByText(/KrisFlyer/).first().waitFor()
    await page.getByRole('button', { name: /Copy these cards into my wallet/ }).first().waitFor()
    const saved = await walletOf(page)
    if (saved && saved.cards?.length) throw new Error('opening a shared link changed the visitor’s own wallet')
    page.done()
    await other.close()
  })

  // Card page: a balance drives the allocation.
  const card = await watched(context, `${label} /cards/axis-atlas`)
  await step('card page: a balance is allocated within the caps', async () => {
    await card.goto(`${BASE}/cards/axis-atlas`)
    await hydrated(card)
    const input = card.getByLabel(/on this card$/).first()
    await input.fill('200000')
    await input.press('Tab')
    // Atlas's Group A allowance is 30,000 EDGE Miles a year: the page says so somewhere.
    await card.getByText(/30,000/).first().waitFor({ timeout: 5000 })
  })
  card.done()

  // Programme page: a target ranks the cards.
  const programme = await watched(context, `${label} /programs/singapore-krisflyer`)
  await step('programme page: a target ranks the cards that reach it', async () => {
    await programme.goto(`${BASE}/programs/singapore-krisflyer`)
    await hydrated(programme)
    const input = programme.getByLabel(/you need$/).first()
    await input.fill('60000')
    await input.press('Tab')
    const list = programme.getByRole('list', { name: /Cards ranked by points needed for 60,000/ })
    await list.waitFor({ timeout: 5000 })
    if ((await list.getByRole('listitem').count()) < 2) throw new Error('fewer than two cards ranked')
  })
  programme.done()

  // Compare from the URL.
  const compare = await watched(context, `${label} /compare`)
  await step('compare: two cards side by side from the URL', async () => {
    await compare.goto(`${BASE}/compare?cards=axis-atlas,hdfc-infinia`)
    await hydrated(compare)
    await compare.getByText(/Atlas/).first().waitFor()
    await compare.getByText(/Infinia/).first().waitFor()
  })
  compare.done()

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
