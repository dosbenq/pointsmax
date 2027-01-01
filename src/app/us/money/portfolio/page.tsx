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
import '@/components/money/viz/viz.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Your portfolio: what it is worth and why | PointsMax',
    description: 'Every stock and fund you hold, month by month: what you put in, what the market added, your mix, and which holdings did it. Read from your broker’s files in your browser, sent nowhere.',
    path: '/us/money/portfolio',
  })
}

/** The portfolio page. Prerendered empty; a visitor's own holdings are read from this browser after hydration. */
export default function MoneyPortfolioPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'US money', path: '/us/money' }, { name: 'Portfolio', path: '/us/money/portfolio' }])} />
      {/* Before anything else runs: a returning visitor's page is marked (money.css). */}
      <script dangerouslySetInnerHTML={{ __html: moneyPrepaintScript('us') }} />
      <div className="pm-page">
        <RegionProvider value="us"><MoneyApp page="portfolio" /></RegionProvider>
      </div>
    </SiteShell>
  )
}
