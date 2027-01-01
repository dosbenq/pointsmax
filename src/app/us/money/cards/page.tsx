import { SiteShell } from '@/components/shell/SiteShell'
import { UsCardsPage } from '@/components/money/us/UsCardsPage'
import { siteOrigin } from '@/config/site'
import { breadcrumbList, JsonLd } from '@/lib/seo/structured-data'
import { pageMetadata } from '@/lib/seo/meta'
import { RegionProvider } from '@/components/money/region'
import '@/components/money/money.css'
import '@/components/money/portfolio.css'
import '@/components/money/today.css'
import '@/components/money/plan/plan.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'What your cash back cards pay you | PointsMax',
    description: 'What your spending earns on each American cash back card in a year after its fee, the best two together, and what carrying a balance costs.',
    path: '/us/money/cards',
  })
}

/** The cards as part of the money pages. The wallet and the statements are read from this browser. */
export default function MoneyCardsPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'US money', path: '/us/money' }, { name: 'Cards', path: '/us/money/cards' }])} />
      <div className="pm-page">
        <RegionProvider value="us"><UsCardsPage /></RegionProvider>
      </div>
    </SiteShell>
  )
}
