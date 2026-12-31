import { SiteShell } from '@/components/shell/SiteShell'
import { CardsPage } from '@/components/money/plan/CardsPage'
import { cardBacks } from '@/lib/money/plan/card-backs'
import { siteOrigin } from '@/config/site'
import { breadcrumbList, JsonLd } from '@/lib/seo/structured-data'
import { pageMetadata } from '@/lib/seo/meta'
import '@/components/money/money.css'
import '@/components/money/portfolio.css'
import '@/components/money/today.css'
import '@/components/money/plan/plan.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'What your cards pay you, in rupees | PointsMax',
    description: 'What your spending earns on each Indian card in a year after its fee, what that becomes when invested, and what carrying a balance costs.',
    path: '/money/cards',
  })
}

/** The cards as part of the money pages. The wallet and the statements are read from this browser. */
export default function MoneyCardsPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'Money', path: '/money' }, { name: 'Cards', path: '/money/cards' }])} />
      <div className="pm-page">
        <CardsPage cards={cardBacks()} />
      </div>
    </SiteShell>
  )
}
