import type { MetadataRoute } from 'next'
import type { DataIndex } from '@/lib/guide/calc'

type Entry = MetadataRoute.Sitemap[number]

/**
 * Every indexable page: home, the indexes, wallet, compare, changes, how we
 * check, each guide, card, bank and programme, privacy and terms. Built from
 * the same lists the pages' generateStaticParams use (the client bundle's
 * cards, banks and programmes, and the guide sources), so the two cannot
 * drift. Only bare paths: a shared wallet (/wallet?w=...) or a comparison
 * (/compare?cards=...) is the same static page with state in the query, and
 * its canonical URL is the bare path. /kit (internal, noindex) is never listed.
 */
export function buildSitemap(index: DataIndex, guides: readonly { slug: string }[], origin: string): MetadataRoute.Sitemap {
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
    at('/guides', checked, 0.9),
    at('/cards', checked, 0.9),
    at('/banks', checked, 0.7),
    at('/programs', checked, 0.9),
    at('/wallet', checked, 0.8),
    at('/compare', checked, 0.7),
    at('/changes', checked, 0.8),
    at('/how-we-check', checked, 0.4),
    ...guides.map((g) => at(`/guides/${g.slug}`, checked, 0.8)),
    ...index.cards.map((c) => at(`/cards/${c.slug}`, bankChecked(c.bank), 0.7)),
    ...index.banks.map((b) => at(`/banks/${b.slug}`, b.checkedOn, 0.6)),
    ...index.programmes.map((p) => at(`/programs/${p.slug}`, programmeChecked(p.slug), 0.7)),
    at('/privacy', null, 0.2),
    at('/terms', null, 0.2),
  ]
}
