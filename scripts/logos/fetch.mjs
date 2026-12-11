// Re-runnable: reads scripts/logos/recipe.json (slug -> Wikimedia file name), fetches the
// originals politely (one at a time, with pauses) into REFS_DIR (outside the repo), cleans the
// SVGs and writes public/logos/<slug>.svg, src/data/guide/programme-logos.json and
// research/programme-logos.json. Usage: node scripts/logos/fetch.mjs [--offline]
import { mkdir, readFile, writeFile, access } from 'node:fs/promises'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const REFS = process.env.REFS_DIR ?? '/tmp/claude-0/s/141783719509/scratchpad/logo-refs'
const UA = 'PointsMaxLogoFetch/1.0'
const API = 'https://en.wikipedia.org/w/api.php'
const offline = process.argv.includes('--offline')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// curl honours the session's HTTPS proxy settings (Node's fetch does not)
function curl(url) {
  // Wikimedia answers 429 with Retry-After (about 10 minutes): wait it out, politely.
  for (let a = 0; a < 12; a++) {
    const r = spawnSync('curl', ['-sSfL', '-A', UA, url], { maxBuffer: 64 * 1024 * 1024 })
    if (r.status === 0) return r.stdout
    spawnSync('sleep', [String(a < 2 ? 60 : 600)])
  }
  throw new Error('failed ' + url)
}
async function getJson(url) { return JSON.parse(curl(url).toString('utf8')) }
async function getBuf(url) { return curl(url) }
const exists = (p) => access(p).then(() => true, () => false)

export function cleanSvg(src) {
  let s = src.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[\s\S]*?>\s*/gi, '').replace(/<!--[\s\S]*?-->/g, '')
  s = s.replace(/<(metadata|script|foreignObject|image|title|desc)\b[\s\S]*?<\/\1>/gi, '')
  s = s.replace(/<(metadata|script|image|title|desc)\b[^>]*\/>/gi, '')
  s = s.replace(/<(sodipodi|inkscape|rdf|cc|dc):[\s\S]*?(<\/\1:[^>]*>|\/>)/g, '')
  s = s.replace(/<sodipodi:[^>]*\/>/g, '')
  s = s.replace(/\s(xmlns:(?!xlink)[a-z]+|(?:inkscape|sodipodi|serif|rdf|cc|dc):[\w-]+|xml:space|enable-background|data-[\w-]+)="[^"]*"/gi, '')
  s = s.replace(/\s(on\w+)="[^"]*"/gi, '')
  s = s.replace(/\s(?:xlink:)?href="(?!#)[^"]*"/gi, '')
  s = s.replace(/>\s+</g, '><').trim()
  if (!/viewBox=/.test(s)) {
    const w = /<svg[^>]*\swidth="([\d.]+)(?:px)?"/.exec(s)?.[1]
    const h = /<svg[^>]*\sheight="([\d.]+)(?:px)?"/.exec(s)?.[1]
    if (w && h) s = s.replace('<svg', `<svg viewBox="0 0 ${w} ${h}"`)
  }
  s = s.replace(/(<svg[^>]*?)\swidth="[^"]*"/, '$1').replace(/(<svg[^>]*?)\sheight="[^"]*"/, '$1')
  return s
}

const recipe = JSON.parse(await readFile(path.join(root, 'scripts/logos/recipe.json'), 'utf8'))
await mkdir(REFS, { recursive: true })
await mkdir(path.join(root, 'public/logos'), { recursive: true })
const today = new Date().toISOString().slice(0, 10)
const manifest = {}
const research = []
const metaCache = path.join(REFS, 'meta.json')
const meta = (await exists(metaCache)) ? JSON.parse(await readFile(metaCache, 'utf8')) : {}

for (const [slug, r] of Object.entries(recipe)) {
  const name = r.file
  const safe = name.replace(/[^\w.-]+/g, '_')
  const local = path.join(REFS, safe)
  if (!meta[name]) {
    if (offline) { console.log('skip (offline)', slug); continue }
    const q = `${API}?action=query&format=json&prop=imageinfo&iiprop=url|mime|extmetadata&iiextmetadatafilter=LicenseShortName|UsageTerms|Restrictions|Artist&titles=${encodeURIComponent('File:' + name)}`
    const d = await getJson(q)
    const page = Object.values(d.query.pages)[0]
    const ii = page.imageinfo?.[0]
    if (!ii) { console.log('NOT FOUND', slug, name); await sleep(6000); continue }
    meta[name] = { url: ii.url, page: ii.descriptionurl, mime: ii.mime, licence: ii.extmetadata?.LicenseShortName?.value ?? null, restrictions: ii.extmetadata?.Restrictions?.value ?? null }
    await writeFile(metaCache, JSON.stringify(meta, null, 1))
    await sleep(6000)
  }
  const m = meta[name]
  if (!(await exists(local))) {
    await writeFile(local, await getBuf(m.url))
    await sleep(45000) // upload.wikimedia.org throttles originals hard
  }
  if (m.mime !== 'image/svg+xml') { console.log('raster, handle by hand:', slug, name); continue }
  const out = cleanSvg(await readFile(local, 'utf8'))
  await writeFile(path.join(root, 'public/logos', `${slug}.svg`), out)
  manifest[slug] = { src: `/logos/${slug}.svg`, kind: r.kind, pad: r.pad }
  research.push({
    slug, wikimedia_file: name, file_page: m.page, licence_stated: m.licence ?? 'not stated', restrictions: m.restrictions,
    logo_of: r.of, fetched_on: today, note: r.note,
  })
  console.log('ok', slug, out.length, 'bytes')
}
await writeFile(path.join(root, 'src/data/guide/programme-logos.json'), JSON.stringify(manifest, null, 2) + '\n')
await writeFile(path.join(root, 'research/programme-logos.json'), JSON.stringify({ checked_on: today, source: 'Wikimedia Commons / English Wikipedia file pages', entries: research }, null, 2) + '\n')
