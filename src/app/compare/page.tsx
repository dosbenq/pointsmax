import { SiteShell } from '@/components/shell/SiteShell'
import { CompareTool } from '@/components/compare/CompareTool'
import { toEntry, type CompareEntry } from '@/components/compare/entry'
import { data } from '@/lib/guide/client-data'
import { cardFacts, ratingOf } from '@/lib/guide/card-facts-data'
import { pageMetadata } from '@/lib/seo/meta'
import '@/components/wallet/home.css'
import '@/components/compare/compare.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Compare Indian credit cards head to head | PointsMax',
    description: 'Two or three Indian credit cards face to face: which earns more miles at your spend, what each costs after its fee waiver, lounges, markup, our rating, and where their points can go.',
    path: '/compare',
  })
}

/** Two or three cards against each other. The cards live in ?cards=; the page is prerendered empty. */
export default function ComparePage() {
  // The card facts are server-only: each card's few compared facts go to the tool, packed (entry.ts).
  const entries: Record<string, CompareEntry> = Object.fromEntries(data.cards.map((c) => [c.slug, toEntry(cardFacts(c.slug), ratingOf(c.slug))]))
  return (
    <SiteShell current="/compare">
      <div className="pm-page">
        <div className="pm-pagehead">
          <h1 className="pm-display">Compare cards</h1>
          <p className="pm-lead">
            Put two or three cards face to face. We tell you which earns more miles at your spend, what each really costs, and where they differ.
          </p>
        </div>
        {/* A ?cards= link names its own cards: keep the start out of sight until they replace it, so nothing jumps. */}
        <script dangerouslySetInnerHTML={{ __html: "if(/[?&]cards=/.test(location.search))document.documentElement.dataset.comparePending=''" }} />
        <CompareTool entries={entries} />
      </div>
    </SiteShell>
  )
}
