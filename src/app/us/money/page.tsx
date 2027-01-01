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
    title: 'Your money: know what you can still spend this month | PointsMax',
    description: 'Start with four rough numbers or files from your bank, and see what is left this month, where it went and what you own. For American banks, cards and brokers. Read in your browser, sent nowhere.',
    path: '/us/money',
  })
}

/**
 * The money page. Prerendered as its start screen, which is real HTML; a
 * visitor's own year is read from this browser after hydration.
 */
export default function MoneyPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'US money', path: '/us/money' }])} />
      {/* Before anything else runs: a sign-in's answer leaves the address, and a returning visitor's page is marked (money.css). */}
      <script dangerouslySetInnerHTML={{ __html: moneyPrepaintScript('us') }} />
      <div className="pm-page">
        <RegionProvider value="us"><MoneyApp page="home" /></RegionProvider>
      </div>
    </SiteShell>
  )
}
