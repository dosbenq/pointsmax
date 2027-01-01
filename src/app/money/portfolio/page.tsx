import { SiteShell } from '@/components/shell/SiteShell'
import { MoneyApp } from '@/components/money/MoneyApp'
import { moneyPrepaintScript } from '@/lib/money/prepaint'
import { siteOrigin } from '@/config/site'
import { breadcrumbList, JsonLd } from '@/lib/seo/structured-data'
import { pageMetadata } from '@/lib/seo/meta'
import '@/components/money/money.css'
import '@/components/money/portfolio.css'
import '@/components/money/today.css'
import '@/components/money/viz/viz.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Your portfolio: what it is worth and why | PointsMax',
    description: 'Every share and fund you hold, month by month: what you put in, what the market added, your mix, and which holdings did it. Read from your NSDL or CDSL statements in your browser, sent nowhere.',
    path: '/money/portfolio',
  })
}

/** The portfolio page. Prerendered empty; a visitor's own holdings are read from this browser after hydration. */
export default function MoneyPortfolioPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'Money', path: '/money' }, { name: 'Portfolio', path: '/money/portfolio' }])} />
      {/* Before anything else runs: a returning visitor's page is marked (money.css). */}
      <script dangerouslySetInnerHTML={{ __html: moneyPrepaintScript() }} />
      <div className="pm-page">
        <MoneyApp page="portfolio" />
      </div>
    </SiteShell>
  )
}
