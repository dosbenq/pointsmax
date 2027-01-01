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
    title: 'Your net worth and goals | PointsMax',
    description: 'Your portfolio, bank balances, 401(k), IRA and home, less what you owe, with goals tied to real holdings. Kept in your browser, sent nowhere.',
    path: '/us/money/worth',
  })
}

/** The net worth page. Prerendered as the start screen; a visitor's own figures are read from this browser after hydration. */
export default function MoneyWorthPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'US money', path: '/us/money' }, { name: 'Net worth', path: '/us/money/worth' }])} />
      {/* Before anything else runs: a returning visitor's page is marked (money.css). */}
      <script dangerouslySetInnerHTML={{ __html: moneyPrepaintScript('us') }} />
      <div className="pm-page">
        <RegionProvider value="us"><MoneyApp page="worth" /></RegionProvider>
      </div>
    </SiteShell>
  )
}
