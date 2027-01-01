import type { MetadataRoute } from 'next'
import type { DataIndex } from '@/lib/guide/calc'

type Entry = MetadataRoute.Sitemap[number]

/**
 * Every indexable page: the home page, the wallet, the card and programme
 * indexes and pages, compare, the money pages, the map, news, the banks, how we check, privacy and
 * terms. Built from the same lists the pages' generateStaticParams use (the
 * client bundle's cards, programmes and banks), so the two cannot drift. Only
 * bare paths: a shared wallet (/wallet?w=...) or a comparison
 * (/compare?cards=...) is the same static page with state in the query.
 */
export function buildSitemap(index: DataIndex, origin: string): MetadataRoute.Sitemap {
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
    at('/wallet', checked, 0.8),
    at('/cards', checked, 0.9),
    at('/programs', checked, 0.9),
    at('/compare', checked, 0.6),
    at('/money', null, 0.8),
    at('/money/portfolio', null, 0.6),
    at('/money/spending', null, 0.5),
    at('/money/travel', null, 0.5),
    at('/money/worth', null, 0.5),
    at('/money/calculators', null, 0.7),
    at('/money/cards', null, 0.6),
    at('/us/money', null, 0.8),
    at('/us/money/portfolio', null, 0.6),
    at('/us/money/spending', null, 0.5),
    at('/us/money/travel', null, 0.5),
    at('/us/money/worth', null, 0.5),
    at('/us/money/calculators', null, 0.7),
    at('/us/money/cards', null, 0.6),
    at('/map', checked, 0.6),
    at('/news', checked, 0.7),
    at('/banks', checked, 0.6),
    at('/how-we-check', checked, 0.4),
    ...index.cards.map((c) => at(`/cards/${c.slug}`, bankChecked(c.bank), 0.7)),
    ...index.programmes.map((p) => at(`/programs/${p.slug}`, programmeChecked(p.slug), 0.7)),
    ...index.banks.map((b) => at(`/banks/${b.slug}`, b.checkedOn, 0.5)),
    at('/privacy', null, 0.2),
    at('/terms', null, 0.2),
  ]
}
