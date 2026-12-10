import { describe, expect, it } from 'vitest'
import { getGuideModel } from '@/lib/guide/load'
import robots from './robots'
import { buildSitemap } from '@/lib/sitemap'

const ORIGIN = 'https://example.test'

describe('sitemap', () => {
  const model = getGuideModel()
  const urls = buildSitemap(model, ORIGIN).map((entry) => entry.url)

  it('lists the home page, the indexes, wallet, changes, how we check, privacy and terms', () => {
    for (const path of ['/', '/guides', '/cards', '/programs', '/wallet', '/changes', '/how-we-check', '/privacy', '/terms']) {
      expect(urls).toContain(`${ORIGIN}${path}`)
    }
  })

  it('leaves out the holding compare page and the kit', () => {
    expect(urls).not.toContain(`${ORIGIN}/compare`)
    expect(urls).not.toContain(`${ORIGIN}/kit`)
  })

  it('lists every guide, card and programme page from the data', () => {
    expect(model.guides.length + model.cards.length + model.programs.length).toBeGreaterThan(0)
    for (const g of model.guides) expect(urls).toContain(`${ORIGIN}/guides/${g.slug}`)
    for (const c of model.cards) expect(urls).toContain(`${ORIGIN}/cards/${c.slug}`)
    for (const p of model.programs) expect(urls).toContain(`${ORIGIN}/programs/${p.slug}`)
  })

  it('lists the banks index and every bank page', () => {
    expect(urls).toContain(`${ORIGIN}/banks`)
    for (const b of model.banks) expect(urls).toContain(`${ORIGIN}/banks/${b.slug}`)
  })

  it('has no duplicates and no legacy region paths', () => {
    expect(new Set(urls).size).toBe(urls.length)
    expect(urls.filter((url) => /\/(in|us|profile|pricing)(\/|$)/.test(url.slice(ORIGIN.length)))).toEqual([])
  })

  it('dates guide pages by their latest checked transfer', () => {
    const entries = buildSitemap(model, ORIGIN)
    for (const g of model.guides) {
      const entry = entries.find((e) => e.url === `${ORIGIN}/guides/${g.slug}`)
      expect(entry?.lastModified).toBe(g.checkedOn ?? undefined)
    }
  })
})

describe('robots.txt', () => {
  it('allows everything and points at the sitemap', () => {
    process.env.NEXT_PUBLIC_APP_URL = ORIGIN
    expect(robots()).toEqual({ rules: [{ userAgent: '*', allow: '/' }], sitemap: `${ORIGIN}/sitemap.xml` })
  })
})
