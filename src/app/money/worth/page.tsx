import { SiteShell } from '@/components/shell/SiteShell'
import { MoneyApp } from '@/components/money/MoneyApp'
import { moneyPrepaintScript } from '@/lib/money/prepaint'
import { siteOrigin } from '@/config/site'
import { breadcrumbList, JsonLd } from '@/lib/seo/structured-data'
import { pageMetadata } from '@/lib/seo/meta'
import '@/components/money/money.css'
import '@/components/money/portfolio.css'
import '@/components/money/today.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Your net worth and goals | PointsMax',
    description: 'Your portfolio, bank balances, EPF, PPF, gold and property, less what you owe, with goals tied to real holdings. Kept in your browser, sent nowhere.',
    path: '/money/worth',
  })
}

/** The net worth page. Prerendered as the start screen; a visitor's own figures are read from this browser after hydration. */
export default function MoneyWorthPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'Money', path: '/money' }, { name: 'Net worth', path: '/money/worth' }])} />
      {/* Before anything else runs: a returning visitor's page is marked (money.css). */}
      <script dangerouslySetInnerHTML={{ __html: moneyPrepaintScript() }} />
      <div className="pm-page">
        <MoneyApp page="worth" />
      </div>
    </SiteShell>
  )
}
