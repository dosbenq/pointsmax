import { LegalPage, LegalSection } from '@/components/LegalPage'
import { CardReviewMethod } from '@/components/cards/CardReviewMethod'
import { StatusMark } from '@/components/ui/StatusMark'
import { CONTACT_EMAIL } from '@/config/site'
import { formatDate, formatNumber } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'
import { pageMetadata } from '@/lib/seo/meta'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'How we check | PointsMax',
    description: 'Where the rates on PointsMax come from, how the figures and the card ratings are worked out, when the rates were checked, and how to tell us about an error.',
    path: '/how-we-check',
  })
}

export default function HowWeCheckPage() {
  const count = (tier: string) => data.data.routes.filter((r) => r.tier === tier).length
  const total = data.data.routes.length
  return (
    <LegalPage
      title="How we check"
      intro={<>Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time>, across {formatNumber(data.banks.length)} banks, {formatNumber(data.cards.length)} cards and {formatNumber(total)} transfer routes.</>}
    >
      <LegalSection title="Where the rates come from">
        <ul>
          <li><strong>From the bank</strong> ({formatNumber(count('confirmed'))} of {formatNumber(total)} routes): we read the rate, the limit and the terms on the bank’s own pages.</li>
          <li><strong>From card holders</strong> ({formatNumber(count('reported'))}): where a bank does not publish a rate, we use the rate that card holders and tracker sites report, and we check them on the date above. At the same figure, a rate the bank publishes always comes first.</li>
          <li><StatusMark tier="unconfirmed" compact /> <strong>Unconfirmed</strong> ({formatNumber(count('unconfirmed'))}): we could not confirm the route. We say it may exist, and show no rate and no figures.</li>
        </ul>
      </LegalSection>
      <LegalSection title="How the figures are worked out">
        <p>Every figure is what would arrive: points move in whole steps at the bank’s rate, within the yearly or monthly limit, and a limit shared by several partners is one allowance for all of them. Below the smallest transfer, nothing moves. Where a bank has announced a change, you can switch to the figures from its date; where the notice does not clearly cover a programme, we show no figure after that date.</p>
      </LegalSection>
      <CardReviewMethod />
      <LegalSection title="Terms change">
        <p>Banks change rates, limits and partners, sometimes without notice. Before a large transfer, check the rate in your bank’s app. We do not put our own rupee value on a point or a mile; where a bank states what its points are worth, we show the bank’s figure. We do not show award prices or seat availability.</p>
      </LegalSection>
      <LegalSection title="Seen something wrong?">
        <p>Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with the card, the programme and what your bank shows. We check it against the bank’s own terms and correct the page.</p>
      </LegalSection>
    </LegalPage>
  )
}
