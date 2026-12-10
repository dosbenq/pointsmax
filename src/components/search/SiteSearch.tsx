import { getGuideModel } from '@/lib/guide/load'
import { SearchLauncher } from './SearchLauncher'
import type { GuideEntry } from './search-index'

/**
 * The header's search: a button (and "/" or Cmd/Ctrl+K) that opens the
 * palette. Server part: hands the launcher the guide list (titles only; the
 * cards and programmes come from the slim client bundle when the palette
 * first opens, so none of it is on a page's first load).
 */
export function SiteSearch() {
  const guides: GuideEntry[] = getGuideModel().guides.map((g) => ({ slug: g.slug, title: g.title, category: g.category, picks: g.picks.length }))
  return <SearchLauncher guides={guides} />
}
