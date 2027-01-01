#!/usr/bin/env node
// Starts the built app (`npm run build` first) and checks it over HTTP:
// every page in the sitemap answers 200 with one <h1>, the index pages show
// their headings, legacy URLs redirect permanently, unknown slugs are 404,
// and /api/health, robots.txt, sitemap.xml and the security headers are right.
import { spawn } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { decodeHtml, evidenceTokens } from './evidence-tokens.mjs'

const EVIDENCE = evidenceTokens()

const PORT = Number(process.env.SMOKE_PORT ?? 4010)
const BASE_URL = `http://127.0.0.1:${PORT}`
const START_TIMEOUT_MS = 90_000

// Index and fixed pages: the <title> and <h1> text they must show.
const PAGES = {
  '/': { title: 'PointsMax', h1: /how far your card points/i },
  '/wallet': { title: 'wallet', h1: /^Your wallet$/ },
  '/cards': { title: 'Cards', h1: /^Cards$/ },
  '/programs': { title: 'programmes', h1: /^Programmes$/ },
  '/privacy': { title: 'Privacy', h1: /^Privacy$/ },
  '/terms': { title: 'Terms', h1: /^Terms$/ },
  '/how-we-check': { title: 'How we check', h1: /./ },
  '/compare': { title: 'Compare', h1: /^Compare cards$/ },
  '/news': { title: 'News', h1: /^News$/ },
  '/banks': { title: 'banks', h1: /^Banks$/ },
  '/money': { title: 'Your money', h1: /^Know what you can spend\.$/ },
  '/money/portfolio': { title: 'Your portfolio', h1: /^Your portfolio starts with one statement\.$/ },
  '/money/spending': { title: 'Your spending', h1: /^Know what you can spend\.$/ },
  '/money/travel': { title: 'Your trips', h1: /^Colour in where you have been$/ },
  '/money/worth': { title: 'net worth', h1: /^Know what you can spend\.$/ },
  '/money/calculators': { title: 'SIP, PPF, NPS, home loan and retirement calculators', h1: /^See what your saving becomes$/ },
  '/money/cards': { title: 'What your cards pay you', h1: /^See what your cards pay you$/ },
  '/us/money': { title: 'Your money', h1: /^Know what you can spend\.$/ },
  '/us/money/portfolio': { title: 'Your portfolio', h1: /^Your portfolio starts with one statement\.$/ },
  '/us/money/spending': { title: 'Your spending', h1: /^Know what you can spend\.$/ },
  '/us/money/travel': { title: 'Your trips', h1: /^Color in where you have been$/ },
  '/us/money/worth': { title: 'net worth', h1: /^Know what you can spend\.$/ },
  '/us/money/calculators': { title: '401(k), IRA, HSA, mortgage and retirement calculators', h1: /^See what your saving becomes$/ },
  '/us/money/cards': { title: 'What your cash back cards pay you', h1: /^See what your cards pay you$/ },
  // --- map (travel map lane) ---
  '/map': { title: 'travel map', h1: /^Your travel map$/ },
  // --- end map ---
}

// Pages that exist but are not in the sitemap (none since /kit went).
const UNLISTED = []

// Query-string states of static pages: the same page, canonical to the bare path.
// --- map (travel map lane): a shared map is the same static page ---
const MAP_STATES = ['/map?m=1~h:BOM~b:DXB.SIN.LON~w:TYO.DPS']
// --- end map ---
const STATES = [...MAP_STATES, '/money?example=1', '/money/portfolio?example=1', '/us/money?example=1', '/wallet?w=1~hdfc-infinia.150000_axis-atlas', '/wallet?w=1~hdfc-infinia.150000_axis-atlas~g:singapore-krisflyer.80000~m:marble-stand', '/wallet?card=axis-atlas&points=50000', '/cards?bank=hdfc', '/compare?cards=axis-atlas,hdfc-infinia']

// Old app URLs: permanent redirect to the closest page of the guide.
const REDIRECTS = {
  '/in': '/',
  '/us': '/',
  '/in/privacy': '/privacy',
  '/in/terms': '/terms',
  '/us/terms': '/terms',
  '/in/cards': '/cards',
  '/in/programs': '/programs',
  '/in/profile': '/',
  '/us/trips/abc': '/',
  '/profile': '/',
  '/pricing': '/',
  '/calculator': '/',
  '/award-search': '/',
  '/how-it-works': '/how-we-check',
  '/cards/': '/cards',
  // v5: Changes became News; Guides went (to News or the programme they were about).
  '/changes': '/news',
  '/guides': '/news',
  '/guides/axis-atlas-rate-change': '/news',
  '/guides/cards-that-transfer-to-krisflyer': '/programs/singapore-krisflyer',
  '/guides/not-a-real-guide': '/news',
  // Guides retired in v2.
  '/guides/hdfc-infinia-transfer-partners': '/cards/hdfc-infinia',
}

// Redirects whose query string must arrive intact (share links from v3 and v4, and the older home page's link). Temporary: / is a page of its own.
const REDIRECT_QUERIES = {
  '/?w=1~axis-atlas.100000~g:singapore-krisflyer.80000': '/wallet?w=1~axis-atlas.100000~g:singapore-krisflyer.80000',
  '/?w=1~hdfc-infinia.150000_axis-atlas~d:2027-01-01': '/wallet?w=1~hdfc-infinia.150000_axis-atlas~d:2027-01-01',
  '/?card=axis-atlas&points=50000': '/wallet?card=axis-atlas&points=50000',
}

const MUST_404 = ['/not-a-real-page', '/kit', '/cards/not-a-real-card', '/programs/not-a-real-programme', '/banks/not-a-real-bank']

const failures = []
function check(ok, message) {
  if (!ok) failures.push(message)
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForServer() {
  const deadline = Date.now() + START_TIMEOUT_MS
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`)
      if (res.ok) return
    } catch {
      // Keep polling until timeout.
    }
    await sleep(1000)
  }
  throw new Error(`Server did not become ready within ${START_TIMEOUT_MS}ms`)
}

function textOf(html, tag, headOnly = false) {
  if (headOnly) html = html.slice(0, html.indexOf('</head>'))
  return [...html.matchAll(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) =>
    m[1].replace(/<[^>]+>/g, '').replace(/&#x27;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(),
  )
}

async function getPage(path) {
  const res = await fetch(`${BASE_URL}${path}`, { redirect: 'manual' })
  return { res, html: await res.text() }
}

async function checkPage(path, expect = {}) {
  const { res, html } = await getPage(path)
  check(res.status === 200, `${path}: expected 200, got ${res.status}`)
  if (res.status !== 200) return
  const h1s = textOf(html, 'h1')
  check(h1s.length === 1, `${path}: expected one <h1>, found ${h1s.length}`)
  if (expect.h1) check(expect.h1.test(h1s[0] ?? ''), `${path}: <h1> "${h1s[0]}" does not match ${expect.h1}`)
  const [title] = textOf(html, 'title', true)
  check(Boolean(title?.includes(expect.title ?? 'PointsMax')), `${path}: <title> "${title}" lacks "${expect.title ?? 'PointsMax'}"`)
  check(html.includes('href="/privacy"') && html.includes('href="/terms"'), `${path}: footer links to privacy and terms missing`)
  // Canonical: the bare path (query-string states included); noindex pages need none.
  const bare = path.split('?')[0].replace(/\/$/, '')
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  if (expect.noindex) check(/<meta name="robots" content="noindex/.test(html), `${path}: expected noindex`)
  else check(canonical !== undefined && new URL(canonical).pathname.replace(/\/$/, '') === bare, `${path}: canonical ${canonical} is not the bare path`)
  if (!expect.noindex) check(/<meta property="og:image" content="[^"]+"/.test(html), `${path}: no og:image`)
  // Structured data: every block parses and names its type; detail pages carry their breadcrumb trail.
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1])
  const types = []
  for (const b of blocks) {
    try {
      const d = JSON.parse(b)
      for (const x of Array.isArray(d) ? d : [d]) {
        check(x['@context'] === 'https://schema.org' && typeof x['@type'] === 'string', `${path}: JSON-LD without @context or @type`)
        types.push(x['@type'])
      }
    } catch {
      check(false, `${path}: JSON-LD that does not parse`)
    }
  }
  check(types.includes('WebSite'), `${path}: no WebSite JSON-LD`)
  if (/^\/(cards|programs|banks)\/[^/?]+$/.test(path)) check(types.includes('BreadcrumbList'), `${path}: no BreadcrumbList JSON-LD`)
  if (path === '/news') check(types.includes('NewsArticle'), `${path}: no NewsArticle JSON-LD`)
  // The restored pages are reachable from every page: header links and the search control.
  for (const href of ['/wallet', '/cards', '/programs', '/compare', '/news', '/banks']) check(html.includes(`href="${href}"`), `${path}: no link to ${href} in the header or footer`)
  check(/aria-keyshortcuts="\/"/.test(html), `${path}: no search control`)
  // No evidence in the page: not in the text, not in the React payload.
  const text = decodeHtml(html)
  const leaks = EVIDENCE.filter((t) => text.includes(t))
  check(leaks.length === 0, `${path}: evidence in the page: ${leaks.slice(0, 3).map((t) => JSON.stringify(t)).join(', ')}`)
}

async function sitemapPaths() {
  const res = await fetch(`${BASE_URL}/sitemap.xml`)
  check(res.status === 200, `/sitemap.xml: expected 200, got ${res.status}`)
  const xml = await res.text()
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
  for (const path of Object.keys(PAGES)) check(paths.includes(path), `/sitemap.xml: missing ${path}`)
  for (const kind of ['cards', 'programs', 'banks']) {
    check(paths.some((p) => p.startsWith(`/${kind}/`)), `/sitemap.xml: no /${kind}/<slug> page listed`)
  }
  return paths
}

async function main() {
  // Every page the sitemap lists, including the detail pages built from the data.
  const paths = await sitemapPaths()
  for (const path of paths) await checkPage(path, PAGES[path])
  for (const path of UNLISTED) {
    check(!paths.includes(path), `/sitemap.xml: ${path} should not be listed`)
    await checkPage(path, { title: 'PointsMax', h1: /./, noindex: true })
  }
  for (const path of STATES) await checkPage(path, PAGES[path.split('?')[0]] ?? {})

  // Every prerendered page is in the sitemap or deliberately unlisted, and the other way round.
  const built = []
  const appDir = path.join(process.cwd(), '.next', 'server', 'app')
  const walkHtml = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) walkHtml(p)
      else if (e.name.endsWith('.html') && !e.name.startsWith('_')) built.push('/' + path.relative(appDir, p).replace(/\.html$/, '').replace(/^index$/, ''))
    }
  }
  walkHtml(appDir)
  for (const page of built) check(paths.includes(page) || UNLISTED.includes(page), `${page}: prerendered but neither in the sitemap nor unlisted`)
  for (const page of paths) check(built.includes(page), `${page}: in the sitemap but not prerendered`)

  for (const [from, to] of Object.entries(REDIRECTS)) {
    const res = await fetch(`${BASE_URL}${from}`, { redirect: 'manual' })
    const location = new URL(res.headers.get('location') ?? '', BASE_URL)
    const target = location.pathname + location.hash
    check(res.status === 308 && (target === to || location.pathname === to), `${from}: expected 308 to ${to}, got ${res.status} ${target}`)
  }
  for (const [from, to] of Object.entries(REDIRECT_QUERIES)) {
    const res = await fetch(`${BASE_URL}${from}`, { redirect: 'manual' })
    const location = new URL(res.headers.get('location') ?? '', BASE_URL)
    const target = decodeURIComponent(location.pathname + location.search)
    check(res.status === 307 && target === to, `${from}: expected 307 to ${to}, got ${res.status} ${target}`)
  }

  for (const path of MUST_404) {
    const { res, html } = await getPage(path)
    check(res.status === 404, `${path}: expected 404, got ${res.status}`)
    check(html.includes('find that page'), `${path}: 404 page content missing`)
  }

  const health = await fetch(`${BASE_URL}/api/health`)
  const body = await health.json().catch(() => null)
  check(health.status === 200 && body?.ok === true && typeof body?.version === 'string', `/api/health: got ${health.status} ${JSON.stringify(body)}`)

  const robots = await fetch(`${BASE_URL}/robots.txt`)
  const robotsText = await robots.text()
  check(robots.status === 200 && /Allow: \/\s/.test(robotsText) && robotsText.includes('/sitemap.xml'), `/robots.txt: unexpected ${robots.status} ${robotsText}`)

  const home = await fetch(`${BASE_URL}/`)
  const csp = home.headers.get('content-security-policy') ?? ''
  check(csp.split('default-src').length === 2, `/: expected exactly one Content-Security-Policy, got "${csp}"`)
  // Gmail's API and Microsoft's mail and sign-in (the money page) are allowed to be fetched from, and nothing else of Google's is.
  check(csp.includes("connect-src 'self' https://*.sentry.io https://gmail.googleapis.com https://graph.microsoft.com https://login.microsoftonline.com;") && !/stripe|google/i.test(csp.replace('https://gmail.googleapis.com', '')), `/: unexpected CSP "${csp}"`)

  for (const asset of ['/art/marks/singapore-krisflyer.svg', '/card-art/axis-atlas.svg']) {
    const res = await fetch(`${BASE_URL}${asset}`)
    check(res.status === 200 && /max-age=86400/.test(res.headers.get('cache-control') ?? ''), `${asset}: expected a day of caching, got ${res.status} ${res.headers.get('cache-control')}`)
  }

  // --- map (travel map lane): the country shapes are our own, cached like the art, and India's border is the official one ---
  {
    const res = await fetch(`${BASE_URL}/geo/countries.json`)
    const topo = res.ok ? await res.json() : null
    check(res.status === 200 && /max-age=86400/.test(res.headers.get('cache-control') ?? ''), `/geo/countries.json: expected a day of caching, got ${res.status} ${res.headers.get('cache-control')}`)
    check(Boolean(topo?.objects?.countries?.geometries?.some((g) => g.id === '356')), '/geo/countries.json: no India (356)')
  }
  // --- end map ---

  for (const path of ['/opengraph-image', '/icon', '/apple-icon']) {
    const res = await fetch(`${BASE_URL}${path}`)
    check(res.status === 200 && res.headers.get('content-type') === 'image/png', `${path}: expected a PNG, got ${res.status} ${res.headers.get('content-type')}`)
  }

  // No evidence in any script the browser can load either.
  const chunks = []
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name.endsWith('.js')) chunks.push(p)
    }
  }
  walk(path.join(process.cwd(), '.next', 'static'))
  for (const file of chunks) {
    const js = readFileSync(file, 'utf8')
    const leaks = EVIDENCE.filter((t) => js.includes(t) || js.includes(JSON.stringify(t).slice(1, -1)))
    check(leaks.length === 0, `${path.relative(process.cwd(), file)}: evidence in a browser script: ${leaks.slice(0, 3).map((t) => JSON.stringify(t)).join(', ')}`)
  }
  check(chunks.length > 0, '.next/static: no scripts found (run npm run build first)')

  return paths.length
}

async function run() {
  const server = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'start', '--', '-p', String(PORT)], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
    // Own process group, so stopping it also stops the `next start` child npm spawns.
    detached: process.platform !== 'win32',
  })
  server.stdout.on('data', (chunk) => process.stdout.write(chunk))
  server.stderr.on('data', (chunk) => process.stderr.write(chunk))

  try {
    await waitForServer()
    const pages = await main()
    if (failures.length) {
      console.error(`Smoke checks failed (${failures.length}):`)
      for (const f of failures) console.error(`- ${f}`)
      process.exitCode = 1
    } else {
      console.log(`Smoke checks passed against ${BASE_URL}: ${pages} sitemap pages, ${Object.keys(REDIRECTS).length + Object.keys(REDIRECT_QUERIES).length} redirects, ${MUST_404.length} 404s`)
    }
  } finally {
    await stopServer(server)
  }
}

async function stopServer(proc) {
  const signal = (name) => {
    try {
      if (process.platform === 'win32') proc.kill(name)
      else process.kill(-proc.pid, name)
    } catch {
      // already exited
    }
  }
  signal('SIGTERM')
  await sleep(1000)
  signal('SIGKILL')
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
