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
    title: 'Your money: every bank statement on one clear page | PointsMax',
    description: 'Connect Gmail or choose your statement PDFs, and see what came in, what went out, what you kept and where you travelled. For Indian banks. Read in your browser, sent nowhere.',
    path: '/money',
  })
}

/**
 * The money page. Prerendered as its start screen, which is real HTML; a
 * visitor's own year is read from this browser after hydration.
 */
export default function MoneyPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'Money', path: '/money' }])} />
      {/* Before anything else runs: a sign-in's answer leaves the address, and a returning visitor's page is marked (money.css). */}
      <script dangerouslySetInnerHTML={{ __html: moneyPrepaintScript() }} />
      <div className="pm-page">
        <MoneyApp page="home" />
      </div>
    </SiteShell>
  )
}
