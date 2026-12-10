import { readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { GUIDE_SOURCES } from '@/components/guides/content'
import { data } from '@/lib/guide/client-data'
import robots from './robots'
import { buildSitemap } from '@/lib/sitemap'

const ORIGIN = 'https://example.test'

describe('sitemap', () => {
  const entries = buildSitemap(data, GUIDE_SOURCES, ORIGIN)
  const urls = entries.map((entry) => entry.url)

  it('lists the home page, the indexes, wallet, compare, changes, how we check, privacy and terms', () => {
    for (const path of ['/', '/guides', '/cards', '/programs', '/wallet', '/compare', '/changes', '/how-we-check', '/privacy', '/terms']) {
      expect(urls).toContain(`${ORIGIN}${path}`)
    }
  })

  it('leaves out the kit and every URL with a query string', () => {
    expect(urls).not.toContain(`${ORIGIN}/kit`)
    expect(urls.filter((u) => u.includes('?'))).toEqual([])
  })

  it('lists exactly the routes under src/app that render a page (except /kit), with every dynamic segment expanded', () => {
    const appDir = path.join(process.cwd(), 'src', 'app')
    const pages: string[] = []
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) walk(path.join(dir, e.name))
        else if (/^page\.tsx?$/.test(e.name)) pages.push('/' + path.relative(appDir, dir).split(path.sep).join('/'))
      }
    }
    walk(appDir)
    const statics = pages.filter((p) => !p.includes('[')).map((p) => (p === '/' ? '/' : p.replace(/\/$/, '')))
    const listed = new Set(urls.map((u) => new URL(u).pathname))
    for (const p of statics) if (p !== '/kit') expect(listed.has(p), p).toBe(true)
    const dynamic = pages.filter((p) => p.includes('[')).map((p) => p.replace(/\/\[slug\]$/, ''))
    expect(dynamic.sort()).toEqual(['/banks', '/cards', '/guides', '/programs'])
  })

  it('lists every guide, card, bank and programme page the routes prerender', () => {
    expect(GUIDE_SOURCES.length).toBeGreaterThanOrEqual(8)
    for (const g of GUIDE_SOURCES) expect(urls).toContain(`${ORIGIN}/guides/${g.slug}`)
    for (const c of data.cards) expect(urls).toContain(`${ORIGIN}/cards/${c.slug}`)
    for (const p of data.programmes) expect(urls).toContain(`${ORIGIN}/programs/${p.slug}`)
    expect(urls).toContain(`${ORIGIN}/banks`)
    for (const b of data.banks) expect(urls).toContain(`${ORIGIN}/banks/${b.slug}`)
    expect(urls).toHaveLength(11 + GUIDE_SOURCES.length + data.cards.length + data.programmes.length + data.banks.length)
  })

  it('has no duplicates and no legacy region paths', () => {
    expect(new Set(urls).size).toBe(urls.length)
    expect(urls.filter((url) => /\/(in|us|profile|pricing)(\/|$)/.test(url.slice(ORIGIN.length)))).toEqual([])
  })

  it('dates pages by when their rates were checked, and leaves the legal pages undated', () => {
    for (const e of entries) {
      if (/\/(privacy|terms)$/.test(e.url)) expect(e.lastModified).toBeUndefined()
      else expect(e.lastModified).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
    const atlas = entries.find((e) => e.url === `${ORIGIN}/cards/axis-atlas`)
    expect(atlas?.lastModified).toBe(data.bank('axis')?.checkedOn)
  })
})

describe('robots.txt', () => {
  it('allows every page (the kit too, so crawlers see its noindex), keeps out /api/ and points at the sitemap', () => {
    process.env.NEXT_PUBLIC_APP_URL = ORIGIN
    expect(robots()).toEqual({ rules: [{ userAgent: '*', allow: '/', disallow: '/api/' }], sitemap: `${ORIGIN}/sitemap.xml` })
  })
})
