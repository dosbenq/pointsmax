import { SiteShell } from '@/components/shell/SiteShell'
import { MoneyApp } from '@/components/money/MoneyApp'
import { moneyPrepaintScript } from '@/lib/money/prepaint'
import { siteOrigin } from '@/config/site'
import { breadcrumbList, JsonLd } from '@/lib/seo/structured-data'
import { pageMetadata } from '@/lib/seo/meta'
import '@/components/money/money.css'
import '@/components/money/portfolio.css'
import '@/components/money/today.css'
import '@/components/money/travel/travel.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Your trips: countries visited and what each cost | PointsMax',
    description: 'Colour in the countries you have been to, and see what each trip cost: flights, stays and every payment there, from your Indian bank statements. Read in your browser, sent nowhere.',
    path: '/money/travel',
  })
}

/** The travel page. Prerendered with an empty map; a visitor's own trips are read from this browser after hydration. */
export default function MoneyTravelPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'Money', path: '/money' }, { name: 'Travel', path: '/money/travel' }])} />
      {/* Before anything else runs: a returning visitor's page is marked (money.css). */}
      <script dangerouslySetInnerHTML={{ __html: moneyPrepaintScript() }} />
      <div className="pm-page">
        <MoneyApp page="travel" />
      </div>
    </SiteShell>
  )
}
