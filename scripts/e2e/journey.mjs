#!/usr/bin/env node
// End-to-end smoke of the main journey in a real browser, against the built
// app (`npm run build` first):
//
//   home: says what the site is, nothing pretends to be the reader's; the
//     example is labelled; "Start your wallet" goes to /wallet
//   wallet: empty shelf; add a card with the keyboard alone (the picker, then
//     the points field in hand); see miles; add a second card; open a row;
//     switch to an announced change; copy the share link; home then shows
//     a summary of the reader's wallet
//   share link: opens in a fresh browser with the same figures; Make it mine;
//     an old /?w= link with goals and material forwards to /wallet and opens
//   card page: points fill the "You get" column
//   programme page: a target fills "Points needed"; wallet cards first
//   compare: from empty with the picker, from a URL, with three cards
//   news: an Atlas wallet sees Atlas first, with its balance in the table;
//     a new reader sees what is coming soonest first
//   search: "/" and the header control find a card, a programme, a bank, news
//   banks: the explanation
//   old URLs: /?w= forwards; /changes and /guides redirect; /kit is gone
//   money: the example, through its four pages and one holding; a faked return from Google and a faked Gmail with
//     locked, made-up statements; the same from Microsoft and Outlook; unlock, dashboard, change a category,
//     reload, remove everything; PDFs by hand
//   map: home, marks that persist, a place, the views, the share link read-only, Make it mine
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
import { makeStatement } from '../money/make-pdf.mjs'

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
// The journey checks dated facts (rates before and after a change, what is next in the news),
// so it always runs on the same day. Timers still run.
const TODAY = new Date('2026-12-18T12:00:00+05:30')

async function watched(context, label) {
  await context.clock.setFixedTime(TODAY)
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

/** A made-up month in the HDFC layout: Rs 1,00,000 in, Rs 40,000 out. */
function statementOf(month, password) {
  return makeStatement({
    head: ['HDFC BANK LIMITED', 'ASHA RAO', 'Account No : 50100123450001', 'RTGS/NEFT IFSC : HDFC0000123', `Statement From : 01/${month}/2026 To : 30/${month}/2026`],
    columns: [{ name: 'Date', x: 30 }, { name: 'Narration', x: 80 }, { name: 'Withdrawal Amt.', x: 580, right: true }, { name: 'Deposit Amt.', x: 690, right: true }, { name: 'Closing Balance', x: 810, right: true }],
    rows: [
      [`01/${month}/26`, 'NEFT CR-EXAMPLE STUDIOS-SALARY', '', '1,00,000.00', '1,50,000.00'],
      [`02/${month}/26`, 'UPI-FLAT RENT-HOME@EXAMPLE', '39,000.00', '', '1,11,000.00'],
      [`05/${month}/26`, 'UPI-SWIGGY-SWIGGY@EXAMPLE', '1,000.00', '', '1,10,000.00'],
    ],
    password,
  })
}

/** Emails, made up: two HDFC months locked with a customer ID, and an Axis month locked with a name and a birthday. */
function fakeMails() {
  const axis = makeStatement({
    head: ['Axis Bank Ltd', 'Account No : 917010000000002', 'IFSC Code : UTIB0000007', 'Statement for the period (From : 01-11-2026 To : 30-11-2026)'],
    columns: [{ name: 'Tran Date', x: 30 }, { name: 'Particulars', x: 130 }, { name: 'Debit', x: 520, right: true }, { name: 'Credit', x: 640, right: true }, { name: 'Balance', x: 780, right: true }],
    rows: [['', 'OPENING BALANCE', '', '', '5,000.00'], ['30-11-2026', 'IMPS/P2A/530112345678/MY OTHER ACCOUNT', '100.00', '', '4,900.00'], ['30-11-2026', 'IMPS REVERSAL/530112345678/MY OTHER ACCOUNT', '', '100.00', '5,000.00']],
    password: 'ASHA1409',
  })
  return {
    m1: { from: 'HDFC Bank <statements@hdfcbank.bank.in>', subject: 'Your account statement for November 2026', day: '2026-12-02', pdf: statementOf('11', '87654321'), says: 'Enter your Customer ID as the password.' },
    m2: { from: 'HDFC Bank <statements@hdfcbank.bank.in>', subject: 'Your account statement for October 2026', day: '2026-11-02', pdf: statementOf('10', '87654321'), says: 'Enter your Customer ID as the password.' },
    m3: { from: 'Axis Bank <statements@axis.bank.in>', subject: 'Account statement for November 2026', day: '2026-12-03', pdf: axis, says: 'Your password is the first four letters of your name in capital letters and your date of birth in DDMM format.' },
    m4: { from: 'Axis Bank <cards@axis.bank.in>', subject: 'Your Credit Card Statement', day: '2026-12-04', pdf: axis, says: '' },
  }
}

/** Those emails in a made-up Gmail. */
async function fakeGmail(context) {
  const mails = fakeMails()
  const asked = []
  const b64 = (data) => Buffer.from(data).toString('base64url')
  await context.route('https://gmail.googleapis.com/**', async (route) => {
    const request = route.request()
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization' }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    asked.push(request.headers().authorization)
    const [, id, part] = new URL(request.url()).pathname.match(/\/messages(?:\/([^/]+))?(\/attachments\/.+)?$/) ?? []
    const m = mails[id]
    const json = !id
      ? { messages: Object.keys(mails).map((k) => ({ id: k })) }
      : part
        ? { data: b64(m.pdf) }
        : { id, internalDate: String(Date.parse(m.day)), payload: { headers: [{ name: 'From', value: m.from }, { name: 'Subject', value: m.subject }], parts: [{ mimeType: 'text/plain', body: { data: b64(m.says) } }, { mimeType: 'application/octet-stream', filename: `${id}.pdf`, body: { attachmentId: 'a', size: m.pdf.length } }] } }
    return route.fulfill({ status: 200, headers, contentType: 'application/json', body: JSON.stringify(json) })
  })
  return asked
}

/** Those emails in a made-up Outlook, one to a page, with a friend's photo among them; and Microsoft's swap of a code for the access. */
async function fakeOutlook(context) {
  const mails = { m0: { from: 'Friend <friend@example.com>', subject: 'Photos', day: '2026-12-05' }, ...fakeMails() }
  const asked = { swap: null, access: [], paths: [] }
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, prefer' }
  const send = (route, json) => route.fulfill({ status: 200, headers, contentType: 'application/json', body: JSON.stringify(json) })
  await context.route('https://login.microsoftonline.com/**', (route) => {
    asked.swap = new URLSearchParams(route.request().postData() ?? '')
    return send(route, { token_type: 'Bearer', scope: 'https://graph.microsoft.com/Mail.Read', expires_in: 3600, access_token: 'made-up-outlook-token' })
  })
  await context.route('https://graph.microsoft.com/**', (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const url = new URL(request.url())
    asked.access.push(request.headers().authorization)
    asked.paths.push(url.pathname)
    const [, id, files, file] = url.pathname.match(/\/messages(?:\/([^/]+))?(\/attachments)?(?:\/(.+))?$/) ?? []
    const m = mails[id]
    if (file) return send(route, { '@odata.type': '#microsoft.graph.fileAttachment', id: file, name: `${id}.pdf`, contentBytes: Buffer.from(m.pdf).toString('base64') })
    if (files) return send(route, { value: [{ id: 'logo', name: 'logo.png' }, { id: 'a', name: `${id}.pdf` }] })
    if (id) return send(route, { id, body: { contentType: 'text', content: m.says } })
    const all = Object.keys(mails)
    const at = Number(url.searchParams.get('$skip') ?? 0)
    const next = at + 1 < all.length ? { '@odata.nextLink': `https://graph.microsoft.com/v1.0/me/messages?$skip=${at + 1}` } : {}
    const x = mails[all[at]]
    return send(route, { ...next, value: [{ id: all[at], internetMessageId: `<${all[at]}@example>`, subject: x.subject, receivedDateTime: `${x.day}T06:00:00Z`, from: { emailAddress: { address: x.from.match(/<(.+)>/)[1] } } }] })
  })
  return asked
}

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

  // Home: what this is and where to start; nothing on it is the reader's.
  const home = await watched(context, `${label} /`)
  let shareLink = ''
  await step('home: explains the site, labels its example, leads to the wallet', async () => {
    await home.goto(`${BASE}/`)
    await hydrated(home)
    await home.getByRole('heading', { level: 1, name: /how far your card points/i }).waitFor()
    await home.getByText('Not your cards: a worked example.', { exact: false }).waitFor()
    check(await home.locator('.hm-own').count() === 0, `${label}: a new visitor sees a wallet summary`)
    await home.getByRole('link', { name: 'Start your wallet' }).first().click()
    await home.waitForURL(`${BASE}/wallet`)
  })
  await step('wallet: empty shelf, then add a card with the keyboard alone', async () => {
    await hydrated(home)
    await home.getByRole('heading', { level: 1, name: 'Your wallet' }).waitFor()
    check(await rows(home).count() === 0, `${label}: results shown on an empty wallet`)
    const add = home.getByRole('button', { name: 'Add your first card' })
    await add.focus()
    await home.keyboard.press('Enter')
    const dialog = home.getByRole('dialog')
    await dialog.getByLabel('Search cards').waitFor()
    await home.keyboard.type('Atlas')
    await home.keyboard.press('Tab')
    await home.keyboard.press('Enter')
    await dialog.waitFor({ state: 'hidden' })
    // The new card is in hand, its points field focused.
    await home.waitForFunction(() => document.activeElement?.closest('.wo-hand') !== null, null, { timeout: 5000 })
    check(/EDGE Miles/.test(await home.evaluate(() => document.querySelector(`label[for="${document.activeElement?.id}"]`)?.textContent ?? '')), `${label}: the focused field is not the Atlas points field`)
    await home.keyboard.type('100000')
    const aeroplan = rows(home).filter({ hasText: 'Air Canada Aeroplan' })
    await aeroplan.first().waitFor({ timeout: 5000 })
    check((await aeroplan.locator('.wl-row__num').textContent())?.trim() === '60,000', `${label}: Atlas 1,00,000 to Aeroplan is not 60,000`)
  })
  await step('wallet: a second card adds to the figures', async () => {
    await home.getByRole('button', { name: 'Add a card' }).click()
    const dialog = home.getByRole('dialog')
    await dialog.getByLabel('Search cards').fill('Infinia')
    await dialog.getByRole('button', { name: /^HDFC Infinia/ }).click()
    await dialog.waitFor({ state: 'hidden' })
    await home.getByLabel('Reward Points on this card').fill('150000')
    await home.waitForFunction(() => [...document.querySelectorAll('.wl-row')].find((r) => r.textContent.includes('Air Canada Aeroplan'))?.querySelector('.wl-row__num')?.textContent.trim() === '1,35,000', null, { timeout: 5000 })
    const saved = await walletOf(home)
    check(saved?.cards?.length === 2, `${label}: wallet not saved with two cards`)
    await home.getByRole('button', { name: 'Put it back' }).click()
    check(await home.locator('.wo-card').count() === 2, `${label}: the shelf does not hold two cards`)
  })
  await step('wallet: a row opens in place and says what limited it', async () => {
    const head = rows(home).filter({ hasText: 'Air Canada Aeroplan' }).getByRole('button').first()
    await head.focus()
    await home.keyboard.press('Enter')
    await home.getByText('Only 30,000 of your 1,00,000 EDGE Miles can go to Group A partners this year.').waitFor()
  })
  await step('wallet: the change switch recalculates', async () => {
    await home.getByRole('button', { name: /^From 1 Jan/ }).click()
    await home.waitForFunction(() => [...document.querySelectorAll('.wl-row')].find((r) => r.textContent.includes('Air Canada Aeroplan'))?.querySelector('.wl-row__num')?.textContent.trim() === '90,000', null, { timeout: 5000 })
    await home.getByRole('button', { name: 'Today' }).click()
  })
  await step('wallet: copy the share link', async () => {
    await home.getByRole('button', { name: 'Copy link' }).click()
    await home.getByText(/Link copied|Copy this link/).waitFor()
    shareLink = await home.evaluate(() => navigator.clipboard.readText()).catch(() => '')
    if (!shareLink) shareLink = await home.getByLabel('Share link').inputValue()
    check(/\/wallet\?w=1~axis-atlas\.100000_hdfc-infinia\.150000$/.test(shareLink), `${label}: share link ${shareLink}`)
  })
  await step('home: a returning reader sees their own wallet', async () => {
    await home.goto(`${BASE}/`)
    await hydrated(home)
    await home.locator('.hm-own').getByText('Axis Atlas and HDFC Infinia').waitFor()
    await home.getByRole('link', { name: 'Open your wallet' }).waitFor()
  })
  home.done()

  // The share link in a fresh browser.
  const fresh = await browser.newContext({ viewport: { width, height } })
  const shared = await watched(fresh, `${label} shared`)
  await step('share link: opens in a fresh browser with the same figures', async () => {
    await shared.goto(shareLink.replace(/^https?:\/\/[^/]+/, BASE))
    await hydrated(shared)
    await shared.getByText(/This is a wallet someone shared with you/).waitFor()
    await shared.waitForFunction(() => [...document.querySelectorAll('.wl-row')].find((r) => r.textContent.includes('Air Canada Aeroplan'))?.querySelector('.wl-row__num')?.textContent.trim() === '1,35,000', null, { timeout: 5000 })
    await shared.getByRole('button', { name: 'Make it mine' }).click()
    check((await walletOf(shared))?.cards?.length === 2, `${label}: Make it mine did not save the wallet`)
    check(!shared.url().includes('w='), `${label}: the share query stayed after Make it mine`)
  })
  await step('old share link: /?w= with goals and material forwards to /wallet and opens', async () => {
    await shared.evaluate(() => localStorage.clear())
    await shared.goto(`${BASE}/?w=1~axis-atlas.100000~g:singapore-krisflyer.80000~m:marble-stand`)
    await hydrated(shared)
    const u = new URL(shared.url())
    check(u.pathname === '/wallet' && decodeURIComponent(u.search) === '?w=1~axis-atlas.100000~g:singapore-krisflyer.80000~m:marble-stand', `${label}: old share link landed on ${shared.url()}`)
    await shared.getByText(/This is a wallet someone shared with you/).waitFor()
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
    await prog.waitForFunction(() => document.querySelector('.pp-table tbody tr td:last-child')?.textContent.match(/\d/), null, { timeout: 5000 })
    const first = await prog.locator('.pp-table tbody tr').first().textContent()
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

  // News: the wallet (Atlas and Infinia, from the wallet journey) puts Atlas's items first.
  const ch = await watched(context, `${label} news`)
  await step('news: a wallet holding Axis Atlas sees its items first, with its balance', async () => {
    await ch.goto(`${BASE}/news`)
    await hydrated(ch)
    await ch.getByRole('heading', { name: 'For the cards in your wallet' }).waitFor()
    const ids = await ch.locator('.nw-item').evaluateAll((els) => els.map((e) => e.id))
    check(ids[0] === 'axis-atlas-2027-01-01-transfer' && ids[1] === 'axis-atlas-2027-07-01-fee', `${label}: news order for an Atlas wallet: ${ids.slice(0, 3).join(', ')}`)
    await ch.locator('#axis-atlas-2027-01-01-transfer').getByRole('button', { name: 'See the before and after' }).click()
    const field = ch.locator('#axis-atlas-2027-01-01-transfer').getByLabel('EDGE Miles on the card')
    check((await field.inputValue()) === '1,00,000', `${label}: the table did not start from the wallet balance (${await field.inputValue()})`)
    const row = ch.locator('#axis-atlas-2027-01-01-transfer tr', { hasText: 'KrisFlyer' })
    await row.getByText('15,000').waitFor({ timeout: 5000 })
    check((await row.textContent()).includes('60,000'), `${label}: Atlas KrisFlyer before is not 60,000`)
  })
  ch.done()
  const fresh2 = await browser.newContext({ viewport: { width, height } })
  const chNew = await watched(fresh2, `${label} news (new reader)`)
  await step('news: a new reader sees what is coming, soonest first', async () => {
    await chNew.goto(`${BASE}/news`)
    await hydrated(chNew)
    check(await chNew.getByRole('heading', { name: 'For the cards in your wallet' }).count() === 0, `${label}: a new reader sees a wallet section`)
    const ids = await chNew.locator('.nw-item').evaluateAll((els) => els.map((e) => e.id))
    check(ids[0] === 'axis-atlas-2027-01-01-transfer' && ids[1] === 'axis-magnus-for-burgundy-2027-01-01-transfer', `${label}: default news order: ${ids.slice(0, 3).join(', ')}`)
  })
  chNew.done()

  // Search: "/" and the header control; a card, a programme, a bank and a news item.
  const sr = await watched(fresh2, `${label} search`)
  await step('search: finds a card, a programme, a bank and a news item', async () => {
    for (const [how, q, path] of [['key', 'atlas', '/cards/axis-atlas'], ['click', 'krisflyer', '/programs/singapore-krisflyer'], ['key', 'hdfc bank', '/banks/hdfc'], ['click', 'leela palace', '/news#axis-magnus-leela-offer-ends']]) {
      await sr.goto(`${BASE}/news`)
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

  // Banks.
  const bg = await watched(fresh2, `${label} banks`)
  await step('bank page: the explanation and the cards', async () => {
    await bg.goto(`${BASE}/banks/axis`)
    await bg.getByRole('heading', { name: 'How Axis transfers work' }).waitFor()
    await bg.getByText('Partners sit in two groups').waitFor()
  })
  bg.done()
  await fresh2.close()

  // Money: the example, then the whole way from Google's answer to a page of one's own.
  const purse = await browser.newContext({ viewport: { width, height } })
  const money = await watched(purse, `${label} money`)
  // On a phone some pages, and the switch for amounts, are in a sheet behind the bar at the bottom.
  const onPhone = width < 768
  const goTo = async (name) => {
    const bar = money.getByRole('navigation', { name: onPhone ? 'Your money, at the bottom' : 'Your money', exact: true })
    if (onPhone && !(await bar.getByRole('link', { name, exact: true }).count())) {
      await bar.getByRole('button').last().click()
      await money.getByRole('dialog', { name: 'More' }).getByRole('link', { name, exact: true }).click()
    } else await bar.getByRole('link', { name, exact: true }).click()
  }
  const switchAmounts = async () => {
    if (!onPhone) return money.getByRole('button', { name: 'Hide amounts' }).click()
    await money.getByRole('navigation', { name: 'Your money, at the bottom' }).getByRole('button').last().click()
    const sheet = money.getByRole('dialog', { name: 'More' })
    await sheet.getByRole('button', { name: /^(Hide|Show) amounts$/ }).click()
    await sheet.getByRole('button', { name: 'Close' }).click()
  }
  const savedMoney = () => money.evaluate(() => localStorage.getItem('pm.money') ?? '')
  await step('money: the example opens and says it is one', async () => {
    await money.goto(`${BASE}/money`)
    await hydrated(money)
    await money.getByRole('button', { name: 'See an example first' }).click()
    await money.getByText('This is an example.').waitFor()
    await money.getByRole('heading', { level: 1, name: /^Rs [\d,]+ (left|over) for / }).waitFor()
    await money.getByRole('heading', { level: 2, name: /^You put Rs.*to work$/ }).waitFor()
    await money.getByRole('button', { name: /^\w+ 20\d\d, about usual$/ }).first().click()
    await goTo('Portfolio')
    await money.getByText('Return a year').first().waitFor()
    await money.getByRole('button', { name: '1 year', exact: true }).click()
    await money.getByRole('button', { name: /^Shares/ }).click()
    const sharesOn = money.getByText(/^Shares, \d+ \w+ \d{4}$/)
    await sharesOn.waitFor()
    const newest = await sharesOn.textContent()
    await money.getByRole('slider', { name: /^Shares, month by month/ }).press('ArrowLeft')
    check((await sharesOn.textContent()) !== newest, `${label}: the month pointed at did not change`)
    await money.getByRole('slider', { name: /^(Drag to move|If) the market/ }).fill('-30')
    await money.getByText('If the market fell 30%').waitFor()
    await money.getByRole('button', { name: /^Motors/ }).first().click()
    await money.getByRole('heading', { level: 1, name: 'Motors' }).waitFor()
    check(!/motors|INE/i.test(money.url()), `${label}: a holding is named in the address`)
    await money.getByRole('button', { name: /^Smaller: / }).click()
    await money.getByRole('heading', { level: 1, name: 'Motors' }).waitFor({ state: 'detached' })
    await money.goBack()
    await money.getByRole('heading', { name: /^You hold \d+ things/ }).waitFor()
    await money.getByRole('button', { name: /^Motors/ }).first().click()
    await money.getByRole('button', { name: 'Back to your portfolio' }).click()
    await money.getByRole('heading', { name: /^You hold \d+ things/ }).waitFor()
    await goTo('Net worth')
    await money.getByRole('heading', { name: 'If you keep going' }).waitFor()
    await goTo('Spending')
    await money.getByRole('button', { name: 'Raise the limit by Rs 100' }).click()
    await money.getByText('Rs 1,100').first().waitFor()
    check((await savedMoney()) === '', `${label}: the example was saved as the visitor's own`)
    await money.getByRole('button', { name: 'Start with yours' }).click()
    await money.getByRole('heading', { level: 1, name: 'Know what you can spend.' }).waitFor()
  })
  await step('money: back from Google, statements are found, unlocked and read', async () => {
    const asked = await fakeGmail(purse)
    await money.evaluate(() => sessionStorage.setItem('pm.money.google', 'once'))
    // Another page first: a change of "#" alone would not load the page again.
    await money.goto('about:blank')
    await money.goto(`${BASE}/money#state=once&access_token=made-up-token&token_type=Bearer&expires_in=3599&scope=https://www.googleapis.com/auth/gmail.readonly`)
    await money.getByRole('heading', { level: 1, name: 'We found 3 statements' }).waitFor()
    check(!money.url().includes('made-up-token'), `${label}: Google's answer stayed in the address`)
    check(await money.getByLabel('PAN').count() === 0, `${label}: asks for a detail no statement needs`)
    await money.getByLabel('Name on the account').fill('Asha Rao')
    await money.getByLabel('Date of birth').fill('1990-09-14')
    await money.getByLabel('HDFC Bank customer ID').fill('99999999')
    await money.getByRole('button', { name: 'Open 3 statements' }).click()
    await money.getByRole('heading', { level: 1, name: '2 statements are still locked' }).waitFor({ timeout: 20_000 })
    await money.getByText('These did not open all of them: your customer ID.').waitFor()
    await money.getByLabel('HDFC Bank customer ID').fill('87654321')
    await money.getByRole('button', { name: 'Try again' }).click()
    await money.getByRole('heading', { level: 2, name: 'You kept Rs 60,000' }).waitFor({ timeout: 20_000 })
    check(asked.every((h) => h === 'Bearer made-up-token'), `${label}: Gmail was asked without the visitor's access`)
  })
  await step('money: the figures, a changed category, and a reload', async () => {
    await money.getByText('Rs 1,00,000 came in and Rs 40,000 went out.').waitFor()
    await goTo('Spending')
    await money.getByRole('heading', { level: 1, name: 'You spent Rs 40,000' }).waitFor()
    await money.getByRole('button', { name: 'October 2026' }).click()
    await money.getByRole('heading', { name: 'Where it went in October' }).waitFor()
    await money.getByRole('button', { name: 'November 2026' }).click()
    await money.getByLabel('What Swiggy is').first().selectOption('groceries')
    await money.getByText('Swiggy now counts as Groceries, everywhere.').waitFor()
    await money.reload()
    await money.getByRole('heading', { level: 1, name: 'You spent Rs 40,000' }).waitFor()
    check((await money.getByLabel('What Swiggy is').first().inputValue()) === 'groceries', `${label}: the changed category was not kept`)
    const saved = await savedMoney()
    for (const secret of ['made-up-token', '87654321', '1990', '14 09', '1409', '50100']) check(!saved.includes(secret), `${label}: "${secret}" was saved`)
    await switchAmounts()
    check(!/Rs\s?\d/.test(await money.locator('main').innerText()), `${label}: an amount shows while amounts are hidden`)
    // One switch for every page: it holds on the next one, until it is turned back.
    await goTo('Overview')
    await money.getByRole('heading', { level: 2, name: /^You kept/ }).waitFor()
    check(!/Rs\s?\d/.test(await money.locator('main').innerText()), `${label}: an amount shows on the next page while amounts are hidden`)
    await switchAmounts()
    await money.getByRole('heading', { level: 2, name: 'You kept Rs 60,000' }).waitFor()
  })
  await step('money: back from Microsoft, Outlook statements are found and read', async () => {
    const asked = await fakeOutlook(purse)
    await goTo('Overview')
    await money.getByRole('button', { name: 'Remove everything' }).click()
    await money.getByRole('button', { name: 'Remove it all' }).click()
    await money.evaluate(() => sessionStorage.setItem('pm.money.microsoft', 'twice made-up-verifier'))
    await money.goto('about:blank')
    await money.goto(`${BASE}/money#code=made-up-code&state=twice&session_state=x`)
    await money.getByRole('heading', { level: 1, name: 'We found 3 statements' }).waitFor()
    check(!money.url().includes('made-up-code'), `${label}: Microsoft's answer stayed in the address`)
    check(asked.swap?.get('code') === 'made-up-code' && asked.swap.get('code_verifier') === 'made-up-verifier' && asked.swap.get('redirect_uri') === `${BASE}/money`, `${label}: the code was not swapped as Microsoft asks`)
    await money.getByLabel('Name on the account').fill('Asha Rao')
    await money.getByLabel('Date of birth').fill('1990-09-14')
    await money.getByLabel('HDFC Bank customer ID').fill('87654321')
    await money.getByRole('button', { name: 'Open 3 statements' }).click()
    await money.getByRole('heading', { level: 2, name: 'You kept Rs 60,000' }).waitFor({ timeout: 20_000 })
    check(asked.access.every((h) => h === 'Bearer made-up-outlook-token'), `${label}: Outlook was asked without the visitor's access`)
    check(!asked.paths.some((p) => p.includes('/m0')), `${label}: an email that is not from a bank was opened`)
    const saved = await savedMoney()
    for (const secret of ['made-up-outlook-token', 'made-up-code', 'made-up-verifier', '87654321']) check(!saved.includes(secret), `${label}: "${secret}" was saved`)
  })
  await step('money: remove everything, then a PDF by hand', async () => {
    await goTo('Overview')
    await money.getByRole('button', { name: 'Remove everything' }).click()
    await money.getByRole('button', { name: 'Remove it all' }).click()
    await money.getByRole('heading', { level: 1, name: 'Know what you can spend.' }).waitFor()
    check((await savedMoney()) === '', `${label}: something was left after removing everything`)
    await money.locator('input[type=file]').setInputFiles([
      { name: 'november.pdf', mimeType: 'application/pdf', buffer: Buffer.from(statementOf('11', 'secret')) },
      { name: 'october.pdf', mimeType: 'application/pdf', buffer: Buffer.from(statementOf('10')) },
    ])
    await money.getByRole('heading', { level: 1, name: '1 statement is still locked' }).waitFor({ timeout: 20_000 })
    await money.getByLabel('Or type its password').fill('secret')
    await money.getByRole('button', { name: 'Try again' }).click()
    await money.getByRole('heading', { level: 2, name: 'You kept Rs 60,000' }).waitFor({ timeout: 20_000 })
  })
  await step('money: four numbers, a payment in one line, a bank text message and a bank spreadsheet', async () => {
    await money.getByRole('button', { name: 'Remove everything' }).click()
    await money.getByRole('button', { name: 'Remove it all' }).click()
    await money.getByRole('button', { name: 'Start with four numbers' }).click()
    for (const [name, n] of [['Comes in a month', '100000'], ['Rent, bills and loans', '40000'], ['Invested', '20000'], ['For everyday things', '20000']]) await money.getByLabel(name, { exact: true }).fill(n)
    await money.getByText('That leaves Rs 20,000 to keep each month.').waitFor()
    await money.getByRole('button', { name: 'See my month' }).click()
    await money.getByRole('heading', { level: 1, name: /^Rs 20,000 for everyday things in / }).waitFor()
    const field = money.locator('main').getByLabel('What did you pay for?').first()
    await field.fill('450 lunch')
    await field.press('Enter')
    await money.getByRole('heading', { level: 1, name: /^Rs 19,550 left for / }).waitFor()
    // From any page: the button that is always there.
    await goTo('Net worth')
    await money.getByRole('button', { name: 'Add a payment' }).first().click()
    const sheet = money.getByRole('dialog', { name: 'Add a payment' })
    await sheet.getByLabel('What did you pay for?').fill('Rs.550.00 debited from A/c XX1234 to VPA swiggy@example. Ref 630112345678. Not you? Call 18002586161')
    await sheet.getByRole('button', { name: 'Add', exact: true }).click()
    await goTo('Overview')
    await money.getByRole('heading', { level: 1, name: /^Rs 19,000 left for / }).waitFor()
    await money.getByRole('button', { name: /^Remove Lunch/ }).click()
    await money.getByRole('heading', { level: 1, name: /^Rs 19,450 left for / }).waitFor()
    await money.getByRole('button', { name: 'Undo' }).last().click()
    await money.reload()
    await money.getByRole('heading', { level: 1, name: /^Rs 19,000 left for / }).waitFor()
    check(!/1234|630112345678|swiggy@/.test(await savedMoney()), `${label}: a detail from the bank's message was saved`)
    const rows = ['Account No,50100123450001', 'IFSC,HDFC0000123', '', 'Date,Narration,Withdrawal Amt.,Deposit Amt.,Closing Balance', '01/11/26,NEFT CR-EXAMPLE STUDIOS-SALARY,,100000.00,150000.00', '02/11/26,UPI-FLAT RENT-HOME@EXAMPLE,39000.00,,111000.00', '05/11/26,UPI-SWIGGY-SWIGGY@EXAMPLE,1000.00,,110000.00']
    await money.locator('input[type=file]').first().setInputFiles([{ name: 'hdfc.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n')) }])
    await money.getByRole('heading', { level: 2, name: 'You kept Rs 60,000' }).waitFor({ timeout: 20_000 })
  })
  await step('US money: the example, then a bank file, beside the Indian page and apart from it', async () => {
    const indian = await savedMoney()
    await money.goto(`${BASE}/us/money`)
    await hydrated(money)
    await money.getByRole('button', { name: 'See an example first' }).click()
    await money.getByRole('heading', { level: 1, name: /^\$[\d,]+ (left|over) for / }).waitFor()
    for (const [page, words] of [['Portfolio', 'Tax if you sold today'], ['Net worth', 'If you keep going'], ['Spending', 'Your everyday limit']]) {
      await goTo(page)
      await money.getByRole('heading', { name: words }).waitFor()
      check(new URL(money.url()).pathname.startsWith('/us/money/'), `${label}: ${page} left the American pages`)
      check(!/Rs\s?\d|lakh|crore/.test(await money.locator('main').innerText()), `${label}: rupees on the American ${page} page`)
    }
    await money.getByRole('button', { name: 'Start with yours' }).click()
    await money.getByRole('heading', { level: 1, name: 'Know what you can spend.' }).waitFor()
    const rows = ['Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #', 'DEBIT,11/05/2026,"STARBUCKS STORE 12345 BROOKLYN NY",-10.00,DEBIT_CARD,3190.00,,', 'DEBIT,11/02/2026,"EXAMPLE PROPERTY MGMT RENT WEB ID: 1",-1800.00,ACH_DEBIT,3200.00,,', 'CREDIT,11/01/2026,"EXAMPLE CORP PAYROLL PPD ID: 2",4000.00,ACH_CREDIT,5000.00,,']
    await money.locator('input[type=file]').first().setInputFiles([{ name: 'Chase4321_Activity_20261130.CSV', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n')) }])
    await goTo('Overview')
    await money.getByRole('heading', { level: 2, name: 'You kept $2,190' }).waitFor({ timeout: 20_000 })
    await money.reload()
    await money.getByRole('heading', { level: 2, name: 'You kept $2,190' }).waitFor()
    check((await savedMoney()) === indian, `${label}: the American page changed the Indian money`)
    await money.getByRole('link', { name: 'India', exact: true }).click()
    await money.getByRole('heading', { level: 2, name: 'You kept Rs 60,000' }).waitFor()
  })
  money.done()
  await purse.close()

  // --- map (travel map lane): home, marks, reload, share link read-only, Make it mine, views ---
  const mapPage = await watched(context, `${label} map`)
  let mapLink = ''
  await step('map: set home, mark places, they persist', async () => {
    await mapPage.goto(`${BASE}/map`)
    await hydrated(mapPage)
    await mapPage.waitForSelector('[data-drawn]', { timeout: 15_000 })
    await mapPage.getByLabel('Home city').selectOption('BOM')
    for (const n of ['Dubai', 'Singapore', 'London']) await mapPage.getByRole('button', { name: `Been to ${n}` }).click()
    for (const n of ['Tokyo', 'Bali']) await mapPage.getByRole('button', { name: `Want to go to ${n}` }).click()
    await mapPage.reload()
    await hydrated(mapPage)
    const saved = await mapPage.evaluate(() => JSON.parse(localStorage.getItem('pm.map') ?? 'null'))
    check(saved?.home === 'BOM' && saved.been.length === 3 && saved.want.length === 2, `${label}: map not saved ${JSON.stringify(saved)}`)
    check((await mapPage.getByRole('button', { name: 'Been to Dubai' }).getAttribute('aria-pressed')) === 'true', `${label}: Dubai not marked after reload`)
    check(/countries 3/i.test((await mapPage.locator('.mp-figs').textContent()).replace(/\s+/g, ' ').replace(/(\D)(\d)/g, '$1 $2')), `${label}: country count`)
  })
  await step('map: a place opens with its distance; the views switch', async () => {
    await mapPage.locator('[data-open="TYO"]').click()
    await mapPage.getByRole('dialog', { name: 'Tokyo' }).getByText('km from Mumbai').waitFor()
    await mapPage.keyboard.press('Escape')
    for (const v of ['From home', 'Globe', 'World']) await mapPage.getByRole('button', { name: v, exact: true }).click()
    await mapPage.getByRole('button', { name: 'Copy a link to your map' }).click()
    mapLink = await mapPage.evaluate(() => navigator.clipboard.readText()).catch(() => '')
    if (!mapLink) mapLink = await mapPage.getByLabel('Share link').inputValue()
    check(/\/map\?m=1~h:BOM~b:DXB\.SIN\.LON~w:TYO\.DPS$/.test(mapLink), `${label}: map link ${mapLink}`)
  })
  mapPage.done()
  const mapFresh = await browser.newContext({ viewport: { width, height } })
  const mapShared = await watched(mapFresh, `${label} shared map`)
  await step('map: a shared link opens read-only, then Make it mine', async () => {
    await mapShared.goto(mapLink.replace(/^https?:\/\/[^/]+/, BASE))
    await hydrated(mapShared)
    await mapShared.getByText('This is a map someone shared with you.').waitFor()
    check(await mapShared.getByRole('button', { name: 'Been to Dubai' }).isDisabled(), `${label}: shared map is not read-only`)
    await mapShared.getByRole('button', { name: 'Make it mine' }).click()
    const mine = await mapShared.evaluate(() => JSON.parse(localStorage.getItem('pm.map') ?? 'null'))
    check(mine?.been?.length === 3 && !mapShared.url().includes('m='), `${label}: Make it mine did not save the map`)
  })
  mapShared.done()
  await mapFresh.close()
  // --- end map ---

  // Old URLs.
  await step('old URLs redirect, pages answer', async () => {
    const res = await fetch(`${BASE}/?w=1~axis-atlas`, { redirect: 'manual' })
    const loc = new URL(res.headers.get('location') ?? '', BASE)
    check(res.status === 307 && loc.pathname + decodeURIComponent(loc.search) === '/wallet?w=1~axis-atlas', `${label}: /?w= -> ${res.status} ${loc.pathname}${loc.search}`)
    for (const [from, to] of [['/changes', '/news'], ['/guides', '/news'], ['/guides/which-axis-card', '/banks/axis']]) {
      const r = await fetch(`${BASE}${from}`, { redirect: 'manual' })
      check(r.status === 308 && new URL(r.headers.get('location') ?? '', BASE).pathname === to, `${label}: ${from} -> ${r.status} ${r.headers.get('location')}`)
    }
    for (const path of ['/wallet', '/compare', '/news', '/banks', '/banks/axis']) {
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
