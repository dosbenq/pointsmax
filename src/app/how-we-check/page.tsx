import Link from 'next/link'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { StatusLegend } from '@/components/ui/StatusMark'
import { Container } from '@/components/ui/Surface'
import { formatDate } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'How we check | PointsMax',
    description: 'What Confirmed, Reported and Unconfirmed mean on PointsMax, when the rates were checked, and what we leave out.',
    path: '/how-we-check',
    sample: false,
  })
}

export default function HowWeCheckPage() {
  return (
    <GuideShell sample={false} current="/how-we-check">
      <Container narrow className="pt-12 md:pt-20">
        <p className="pm-label">How we check</p>
        <h1 className="mt-5 font-display text-g-h1 font-light text-fg [font-variation-settings:'opsz'_144]">Answers you can rely on, and a mark where you should check.</h1>
        <p className="mt-6 text-g-lead text-fg-soft">
          Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time>, across {data.banks.length} banks and {data.cards.length} cards. Banks change their terms, sometimes without notice, so check your bank&apos;s app before a large transfer.
        </p>

        <section aria-labelledby="marks" className="mt-14 border-t border-rule pt-10">
          <h2 id="marks" className="font-display text-g-h3 text-fg">What the marks mean</h2>
          <div className="mt-6 space-y-5 text-g-body text-fg-soft">
            <p><span className="font-semibold text-fg">Confirmed, with no mark.</span> We read the rate, cap and terms on the bank&apos;s own pages. This is the default: a rate with no mark is the bank&apos;s own.</p>
            <p><span className="font-semibold text-fg">Reported.</span> The bank does not publish the rate where we can read it (some show it only after you log in), or publishes it with something left unclear, so we rely on independent trackers. We still work out the numbers, and at the same rate a confirmed route always ranks first.</p>
            <p><span className="font-semibold text-fg">Unconfirmed.</span> We could not confirm the route. We show that it may exist, but no rate and no numbers.</p>
          </div>
          <StatusLegend className="mt-8" />
        </section>

        <section aria-labelledby="numbers" className="mt-14 border-t border-rule pt-10">
          <h2 id="numbers" className="font-display text-g-h3 text-fg">How the numbers are worked out</h2>
          <div className="mt-6 space-y-5 text-g-body text-fg-soft">
            <p>Every figure is what actually arrives: points move in whole steps at the bank&apos;s rate, within the yearly or monthly cap, and a cap shared by several partners is one allowance for all of them. Below a minimum transfer, nothing moves.</p>
            <p>Where a bank has announced a change, you can see the numbers from that date. Where the notice does not clearly cover a partner, we show no new rate for it.</p>
          </div>
        </section>

        <section aria-labelledby="out" className="mt-14 border-t border-rule pt-10">
          <h2 id="out" className="font-display text-g-h3 text-fg">What we leave out</h2>
          <div className="mt-6 space-y-5 text-g-body text-fg-soft">
            <p>We do not say what miles or points are worth in rupees, and we do not show award prices or seat availability. Nothing here is sponsored, there are no affiliate or apply links, and your wallet stays in your browser.</p>
            <p>Start from <Link href="/cards" className="underline decoration-accent underline-offset-4 hover:text-fg">your card</Link> or from <Link href="/programs" className="underline decoration-accent underline-offset-4 hover:text-fg">where you want to go</Link>.</p>
          </div>
        </section>
      </Container>
    </GuideShell>
  )
}
