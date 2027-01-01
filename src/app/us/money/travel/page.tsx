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
import '@/components/money/travel/travel.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Your trips: countries visited and what each cost | PointsMax',
    description: 'Color in the countries you have been to, and see what each trip cost: flights, stays and every payment there, from your card and bank files. Read in your browser, sent nowhere.',
    path: '/us/money/travel',
  })
}

/** The travel page. Prerendered with an empty map; a visitor's own trips are read from this browser after hydration. */
export default function MoneyTravelPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'US money', path: '/us/money' }, { name: 'Travel', path: '/us/money/travel' }])} />
      {/* Before anything else runs: a returning visitor's page is marked (money.css). */}
      <script dangerouslySetInnerHTML={{ __html: moneyPrepaintScript('us') }} />
      <div className="pm-page">
        <RegionProvider value="us"><MoneyApp page="travel" /></RegionProvider>
      </div>
    </SiteShell>
  )
}
