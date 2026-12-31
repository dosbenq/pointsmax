import { SiteShell } from '@/components/shell/SiteShell'
import { Calculators } from '@/components/money/plan/Calculators'
import { cardBacks } from '@/lib/money/plan/card-backs'
import { siteOrigin } from '@/config/site'
import { breadcrumbList, JsonLd } from '@/lib/seo/structured-data'
import { pageMetadata } from '@/lib/seo/meta'
import '@/components/money/money.css'
import '@/components/money/portfolio.css'
import '@/components/money/today.css'
import '@/components/money/plan/plan.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Mutual fund, PPF, NPS and EPF calculators | PointsMax',
    description: 'What a SIP, PPF, NPS, EPF, fixed deposit or Sukanya Samriddhi becomes, year by year and after tax, at the rates in force now.',
    path: '/money/calculators',
  })
}

/** The calculators. They work with nothing added; a visitor's own figures are filled in from this browser. */
export default function CalculatorsPage() {
  return (
    <SiteShell current="/money">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'Money', path: '/money' }, { name: 'Calculators', path: '/money/calculators' }])} />
      <div className="pm-page">
        <Calculators cards={cardBacks()} />
      </div>
    </SiteShell>
  )
}
