import { SiteShell } from '@/components/shell/SiteShell'
import { UsCalculators } from '@/components/money/us/UsCalculators'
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
    title: '401(k), IRA, HSA, mortgage and retirement calculators | PointsMax',
    description: 'What index funds, a 401(k), an IRA, an HSA, a 529 or savings become after tax, what a mortgage really costs, and the age you could stop working. 2027 limits.',
    path: '/us/money/calculators',
  })
}

/** The calculators. They work with nothing added; a visitor's own figures are filled in from this browser. */
export default function CalculatorsPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'US money', path: '/us/money' }, { name: 'Calculators', path: '/us/money/calculators' }])} />
      <div className="pm-page">
        <RegionProvider value="us"><UsCalculators /></RegionProvider>
      </div>
    </SiteShell>
  )
}
