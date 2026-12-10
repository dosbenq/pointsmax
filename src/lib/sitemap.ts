import type { MetadataRoute } from 'next'
import { latestDate, transfersForProgram } from '@/lib/guide/model'
import type { GuideModel } from '@/lib/guide/types'

type Entry = MetadataRoute.Sitemap[number]

/** Every indexable page: home, the indexes, wallet, changes, how we check, each guide, card, bank and programme, privacy and terms. /compare (holding) and /kit are not listed. */
export function buildSitemap(model: GuideModel, origin: string): MetadataRoute.Sitemap {
  const at = (path: string, lastChecked: string | null, priority: number): Entry => ({
    url: `${origin}${path}`,
    ...(lastChecked ? { lastModified: lastChecked } : {}),
    priority,
  })
  const newest = latestDate(model.transfers.map((t) => t.checkedOn))

  return [
    at('/', newest, 1),
    at('/guides', newest, 0.9),
    at('/cards', newest, 0.9),
    at('/banks', newest, 0.7),
    at('/programs', newest, 0.9),
    at('/wallet', newest, 0.8),
    at('/changes', newest, 0.8),
    at('/how-we-check', newest, 0.4),
    ...model.guides.map((g) => at(`/guides/${g.slug}`, g.checkedOn, 0.8)),
    ...model.cards.map((c) => at(`/cards/${c.slug}`, c.checkedOn, 0.7)),
    ...model.banks.map((b) => at(`/banks/${b.slug}`, b.checkedOn, 0.6)),
    ...model.programs.map((p) => at(`/programs/${p.slug}`, latestDate(transfersForProgram(model, p.slug).map((t) => t.checkedOn)), 0.7)),
    at('/privacy', null, 0.2),
    at('/terms', null, 0.2),
  ]
}
