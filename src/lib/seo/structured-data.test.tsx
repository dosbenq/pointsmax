import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { data } from '@/lib/guide/client-data'
import { GUIDE_SOURCES, guideBySlug } from '@/components/guides/content'
import { article, breadcrumbList, crumbs, itemList, JsonLd, lists, webSite } from './structured-data'

const O = 'https://example.test'

describe('structured data', () => {
  it('builds a breadcrumb trail from home to the page, with absolute URLs', () => {
    const b = breadcrumbList(O, crumbs.card(data, 'axis-atlas')!)
    expect(b).toMatchObject({ '@type': 'BreadcrumbList' })
    expect(b.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: O },
      { '@type': 'ListItem', position: 2, name: 'Cards', item: `${O}/cards` },
      { '@type': 'ListItem', position: 3, name: data.card('axis-atlas')!.name, item: `${O}/cards/axis-atlas` },
    ])
  })

  it('has a trail for every card, programme, bank and guide, and none for unknown slugs', () => {
    for (const c of data.cards) expect(crumbs.card(data, c.slug)?.at(-1)?.path).toBe(`/cards/${c.slug}`)
    for (const p of data.programmes) expect(crumbs.programme(data, p.slug)?.at(-1)?.path).toBe(`/programs/${p.slug}`)
    for (const b of data.banks) expect(crumbs.bank(data, b.slug)?.at(-1)?.path).toBe(`/banks/${b.slug}`)
    for (const g of GUIDE_SOURCES) expect(crumbs.guide(guideBySlug(data, g.slug))?.at(-1)?.path).toBe(`/guides/${g.slug}`)
    expect(crumbs.card(data, 'nope')).toBeNull()
    expect(crumbs.guide(null)).toBeNull()
  })

  it('lists every page of an index in order', () => {
    const l = itemList(O, 'Cards', lists.cards(data))
    expect(l.numberOfItems).toBe(data.cards.length)
    expect((l.itemListElement as { position: number }[]).map((x) => x.position)).toEqual(data.cards.map((_, i) => i + 1))
  })

  it('describes a guide as an Article by PointsMax, imaged by its Open Graph route', () => {
    const a = article(O, { path: '/guides/x', headline: 'H', description: 'D', dateModified: '2026-12-10' })
    expect(a).toMatchObject({ '@type': 'Article', image: `${O}/guides/x/opengraph-image`, mainEntityOfPage: `${O}/guides/x`, author: { name: 'PointsMax' } })
  })

  it('renders escaped JSON that parses back to the same object', () => {
    const hostile = { ...webSite(O), description: '</script><script>alert(1)</script>' }
    const html = renderToStaticMarkup(<JsonLd data={hostile} />)
    expect(html).not.toContain('</script><script>')
    const json = html.replace(/^<script type="application\/ld\+json">/, '').replace(/<\/script>$/, '')
    expect(JSON.parse(json)['@type']).toBe('WebSite')
  })
})
