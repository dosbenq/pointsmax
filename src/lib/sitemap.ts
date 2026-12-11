import type { MetadataRoute } from 'next'
import type { DataIndex } from '@/lib/guide/calc'
import { GUIDE_LIST } from '@/components/guides/groups'

type Entry = MetadataRoute.Sitemap[number]

/**
 * Every indexable page: the home page (the wallet), the card and programme
 * indexes and pages, compare, changes, the banks, the guides, how we check,
 * privacy and terms. Built from the same lists the pages' generateStaticParams
 * use (the client bundle's cards, programmes and banks, and the guide list),
 * so the two cannot drift. Only bare paths: a shared wallet (/?w=...) or a
 * comparison (/compare?cards=...) is the same static page with state in the
 * query.
 */
export function buildSitemap(index: DataIndex, origin: string, guides: { slug: string }[] = GUIDE_LIST): MetadataRoute.Sitemap {
  const at = (path: string, lastChecked: string | null, priority: number): Entry => ({
    url: `${origin}${path}`,
    ...(lastChecked ? { lastModified: lastChecked } : {}),
    priority,
  })
  const checked = index.data.checkedOn
  const bankChecked = (bank: string) => index.bank(bank)?.checkedOn ?? checked
  const programmeChecked = (programme: string) =>
    index.routesForProgramme(programme).map((r) => bankChecked(r.bank)).sort().at(-1) ?? checked

  return [
    at('/', checked, 1),
    at('/cards', checked, 0.9),
    at('/programs', checked, 0.9),
    at('/compare', checked, 0.6),
    at('/changes', checked, 0.7),
    at('/banks', checked, 0.6),
    at('/guides', checked, 0.7),
    at('/how-we-check', checked, 0.4),
    ...index.cards.map((c) => at(`/cards/${c.slug}`, bankChecked(c.bank), 0.7)),
    ...index.programmes.map((p) => at(`/programs/${p.slug}`, programmeChecked(p.slug), 0.7)),
    ...index.banks.map((b) => at(`/banks/${b.slug}`, b.checkedOn, 0.5)),
    ...guides.map((g) => at(`/guides/${g.slug}`, checked, 0.6)),
    at('/privacy', null, 0.2),
    at('/terms', null, 0.2),
  ]
}
