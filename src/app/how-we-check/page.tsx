import Link from 'next/link'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import '@/components/guides/guides.css'
import { CardObject } from '@/components/ui/CardObject'
import { StatusMark } from '@/components/ui/StatusMark'
import { Container, Surface } from '@/components/ui/Surface'
import { CONTACT_EMAIL } from '@/config/site'
import type { Route, Tier } from '@/lib/guide/calc'
import { formatDate, formatNumber, ratioText, TIER_TEXT } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'How we check | PointsMax',
    description: 'What Confirmed, Reported and Unconfirmed mean on PointsMax, when the rates were checked, and how to tell us about an error.',
    path: '/how-we-check',
    sample: false,
  })
}

const MEANING: Record<Tier, { name: string; text: string }> = {
  confirmed: { name: 'Confirmed', text: 'We read the rate, the cap and the terms on the bank’s own pages. This is the default, so it carries no mark at all.' },
  reported: { name: 'Reported', text: `${TIER_TEXT.reported.legend} We still work out the numbers, and at the same number a confirmed route always ranks first.` },
  unconfirmed: { name: 'Unconfirmed', text: 'We could not confirm the route. We show that it may exist, and no rate or number at all.' },
}

/** A real route of a featured card for each tier, to show what the mark looks like. */
function specimen(tier: Tier, taken: Set<string>): { route: Route; card: string } | null {
  const featured = data.cards.filter((c) => c.featured && !taken.has(c.slug)).map((c) => c.slug)
  for (const card of featured) {
    const route = data.routesForCard(card).find((r) => r.tier === tier)
    if (route) {
      taken.add(card)
      return { route, card }
    }
  }
  return null
}

export default function HowWeCheckPage() {
  const taken = new Set<string>()
  const counts = (['confirmed', 'reported', 'unconfirmed'] as const).map((t) => ({ tier: t, n: data.data.routes.filter((r) => r.tier === t).length }))
  return (
    <GuideShell sample={false} current="/how-we-check" surface="night">
      <Surface tone="night" pad="tight">
        <Container narrow className="pb-4 pt-6 md:pt-10">
          <p className="pm-label text-accent">How we check</p>
          <h1 className="mt-5 font-display text-g-h1 font-light text-fg [font-variation-settings:'opsz'_144]">No mark means the bank says so.</h1>
          <p className="mt-6 text-g-lead text-fg-soft">
            Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time>, across {formatNumber(data.banks.length)} banks, {formatNumber(data.cards.length)} cards and {formatNumber(data.data.routes.length)} routes. Where a bank does not confirm a rate, one quiet word says so.
          </p>
        </Container>
      </Surface>

      <Surface tone="paper" pad="section">
        <Container narrow>
          <h2 className="pm-g-h2">The three marks</h2>
          <ul className="mt-6 grid gap-3">
            {counts.map(({ tier, n }) => {
              const s = specimen(tier, taken)
              const card = s ? data.card(s.card) : null
              const prog = s ? data.programme(s.route.programme) : null
              return (
                <li key={tier} className="grid grid-cols-[auto_1fr] items-start gap-4 rounded-[var(--pm-r-md)] bg-raised p-5 shadow-[inset_0_0_0_1px_rgb(var(--pm-rule))]">
                  {card ? <CardObject card={card} size="xs" tilt={false} /> : <span />}
                  <div>
                    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-display text-[1.375rem] text-fg">{MEANING[tier].name}</span>
                      <span className="text-[0.8125rem] text-fg-muted">{formatNumber(n)} of {formatNumber(data.data.routes.length)} routes</span>
                    </p>
                    {s && card && prog ? (
                      <p className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-full bg-bg px-3 py-1.5 text-[0.875rem] text-fg">
                        <span>{card.name} to {prog.shortName}</span>
                        {s.route.ratio ? <span className="pm-tabular font-semibold">{ratioText(s.route.ratio)}</span> : null}
                        {tier === 'confirmed' ? <span className="text-fg-muted">(no mark)</span> : <StatusMark tier={tier} />}
                      </p>
                    ) : null}
                    <p className="mt-2 text-g-body text-fg-soft">{MEANING[tier].text}</p>
                  </div>
                </li>
              )
            })}
          </ul>

          <h2 className="pm-g-h2 mt-16">How the numbers are worked out</h2>
          <div className="pm-g-prose">
            <p>Every figure is what actually arrives: points move in whole steps at the bank’s rate, within the yearly or monthly cap, and a cap shared by several partners is one allowance for all of them. Below a minimum, nothing moves. Where a bank has announced a change, you can see the numbers from its date; where the notice does not clearly cover a partner, we show no new number.</p>
          </div>

          <h2 className="pm-g-h2 mt-16">Terms change</h2>
          <div className="pm-g-prose">
            <p>Banks change rates, caps and partners, sometimes without notice, and some show their partner tables only after you log in. That is why a rate can be Reported rather than Confirmed, and why the date above matters. Before a large transfer, check the rate in your bank’s app.</p>
          </div>

          <h2 className="pm-g-h2 mt-16">What we leave out</h2>
          <div className="pm-g-prose">
            <p>We take no commissions and have no apply links. We do not say what points are worth in rupees, and we do not show award prices or seat availability. Nothing here is sponsored, and your wallet stays in your browser.</p>
          </div>

          <div className="mt-16 rounded-[var(--pm-r-md)] bg-accent/[0.07] p-6 shadow-[inset_3px_0_0_rgb(var(--pm-accent))]">
            <h2 className="font-display text-g-h3 text-fg">Seen something wrong?</h2>
            <p className="mt-2 text-g-body text-fg-soft">Write to <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-fg underline decoration-accent underline-offset-4">{CONTACT_EMAIL}</a> with the card, the partner and what your bank shows. We check it against the bank’s own terms and correct the page.</p>
          </div>

          <p className="mt-12 text-[0.9375rem] text-fg-soft">
            Start from <Link href="/cards" className="underline decoration-accent underline-offset-4 hover:text-fg">your card</Link>, from <Link href="/programs" className="underline decoration-accent underline-offset-4 hover:text-fg">where you want to go</Link>, or from <Link href="/changes" className="underline decoration-accent underline-offset-4 hover:text-fg">what is changing</Link>.
          </p>
        </Container>
      </Surface>
    </GuideShell>
  )
}
