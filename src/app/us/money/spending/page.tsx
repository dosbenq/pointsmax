import { SiteShell } from '@/components/shell/SiteShell'
import { MoneyApp } from '@/components/money/MoneyApp'
import { moneyPrepaintScript } from '@/lib/money/prepaint'
import { siteOrigin } from '@/config/site'
import { breadcrumbList, JsonLd } from '@/lib/seo/structured-data'
import { pageMetadata } from '@/lib/seo/meta'
import { RegionProvider } from '@/components/money/region'
import '@/components/money/money.css'
import '@/components/money/portfolio.css'
import '@/components/money/today.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Your spending: where each month went | PointsMax',
    description: 'Every payment from your American bank and card files, sorted: where each month went, what repeats, trips, and an optional daily limit. Read in your browser, sent nowhere.',
    path: '/us/money/spending',
  })
}

/** The spending page. Prerendered as the start screen; a visitor's own payments are read from this browser after hydration. */
export default function MoneySpendingPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'US money', path: '/us/money' }, { name: 'Spending', path: '/us/money/spending' }])} />
      {/* Before anything else runs: a returning visitor's page is marked (money.css). */}
      <script dangerouslySetInnerHTML={{ __html: moneyPrepaintScript('us') }} />
      <div className="pm-page">
        <RegionProvider value="us"><MoneyApp page="spending" /></RegionProvider>
      </div>
    </SiteShell>
  )
}
