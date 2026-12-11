import { SiteShell } from '@/components/shell/SiteShell'
import { CompareTool } from '@/components/compare/CompareTool'
import { startingPairs } from '@/components/compare/model'
import { cardFactRows } from '@/components/cards/CardFactsSummary'
import { data } from '@/lib/guide/client-data'
import { pageMetadata } from '@/lib/seo/meta'
import '@/components/wallet/home.css'
import '@/components/compare/compare.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Compare Indian credit cards for airline and hotel transfers | PointsMax',
    description: 'Two or three Indian credit cards side by side: the programmes each reaches, the rate and limit for every one, which card does better where, and what holding them together adds.',
    path: '/compare',
  })
}

/** Two or three cards side by side. The cards live in ?cards=; the page is prerendered empty. */
export default function ComparePage() {
  // Rating, fee and earning for every card, as plain rows the tool can show beside each chosen card.
  const review = Object.fromEntries(data.cards.map((c) => [c.slug, cardFactRows(c.slug)]))
  return (
    <SiteShell current="/compare">
      <div className="pm-page">
        <div className="pm-pagehead">
          <h1 className="pm-display">Compare cards</h1>
          <p className="pm-lead">
            Put two or three cards side by side: which programmes each one reaches, at what rate and within what limit, which card does better where, and what holding them together adds.
          </p>
        </div>
        {/* A ?cards= link names its own cards: keep the empty state out of sight until they replace it, so nothing jumps. */}
        <script dangerouslySetInnerHTML={{ __html: "if(/[?&]cards=/.test(location.search))document.documentElement.dataset.comparePending=''" }} />
        <CompareTool pairs={startingPairs(data)} review={review} />
      </div>
    </SiteShell>
  )
}
