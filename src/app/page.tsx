import Link from 'next/link'
import type { CSSProperties } from 'react'
import { FeaturedCards, TopPrograms } from '@/components/guide/Browse'
import { ChangeBanner } from '@/components/guide/ChangeNotices'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { ArrowLink, SectionHeading } from '@/components/guide/ui'
import { CardObject } from '@/components/ui/CardObject'
import { Container, Surface } from '@/components/ui/Surface'
import { formatDate, todayISO } from '@/lib/guide/calc/format'
import { data, EXAMPLE_WALLET, RATES_CHECKED } from '@/lib/guide/client-data'
import { getGuideModel } from '@/lib/guide/load'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'PointsMax: what Indian credit card points can become',
    description: 'See what your Indian credit card points become in airline and hotel programmes, within every cap and shared allowance, today and after announced changes.',
    path: '/',
    sample: false,
  })
}

/**
 * Holding layout for the home page: the feature agent for the home instrument
 * replaces the hero with the live tool. Everything shown is real data.
 */
export default function HomePage() {
  const model = getGuideModel()
  const today = todayISO()
  const [lead, ...rest] = model.guides
  const next = data.data.notices.find((n) => n.kind === 'transfer' && n.effective > today)
  const changing = next ? data.data.notices.filter((n) => n.kind === 'transfer' && n.effective === next.effective).flatMap((n) => n.cards).map((s) => data.card(s)).filter((c) => c !== undefined) : []
  const hand = EXAMPLE_WALLET.map((s) => data.card(s)).filter((c) => c !== undefined)

  return (
    <GuideShell sample={false} current="/" endsWithBand surface="night">
      {next && changing.length > 0 ? (
        <ChangeBanner effective={next.effective} cardName={changing.map((c) => c.name).join(' and ')} summary="Today's rates and the new ones are on the card page." href={`/cards/${changing[0].slug}`} today={today} />
      ) : null}

      <Surface tone="night" className="overflow-hidden">
        <Container className="grid items-center gap-12 md:grid-cols-12">
          <div className="md:col-span-6">
            <p className="pm-label text-accent">For Indian credit cards</p>
            <h1 className="mt-5 font-display text-g-display font-light [font-variation-settings:'opsz'_144]">
              What your points can <span className="italic text-accent">really</span> become.
            </h1>
            <p className="mt-7 max-w-[32rem] text-g-lead text-fg-soft">
              Every airline and hotel programme your card reaches, and the miles that actually arrive: within the bank&apos;s caps and shared allowances, today and after announced changes.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-3">
              <Link href="/cards" className="inline-flex min-h-12 items-center rounded-full bg-fg px-6 text-[0.9375rem] font-semibold text-bg transition-transform duration-2 ease-pm active:scale-[0.97]">Find your card</Link>
              <ArrowLink href="/wallet" className="text-fg hover:text-accent">Build your wallet</ArrowLink>
            </div>
            <p className="mt-10 text-[0.8125rem] text-fg-muted">{data.cards.length} cards from {data.banks.length} banks, {data.programmes.length} programmes. Rates checked {formatDate(RATES_CHECKED)}. <Link href="/how-we-check" className="underline decoration-fg/30 underline-offset-4 hover:text-fg">How we check</Link></p>
          </div>
          <div className="relative h-[15rem] sm:h-[19rem] md:col-span-6 md:h-[24rem]" aria-hidden>
            {hand.map((c, i) => (
              <div key={c.slug} className="absolute left-1/2 top-1/2" style={{ transform: `translate(-50%, -50%) translate(${(i - 1.5) * 14}%, ${Math.abs(i - 1.5) * 6}%) rotate(${(i - 1.5) * 8}deg)`, zIndex: i } as CSSProperties}>
                <CardObject card={c} size="lg" priority={i === hand.length - 1} />
              </div>
            ))}
          </div>
        </Container>
      </Surface>

      <Surface tone="paper" aria-labelledby="cards-heading">
        <Container>
          <SectionHeading id="cards-heading" eyebrow="Browse by card" title="Start from the card in your wallet" intro="The cards most people ask about. Every other card is grouped by bank on the cards page." action={<ArrowLink href="/cards">All {data.cards.length} cards</ArrowLink>} />
          <div className="mt-8"><FeaturedCards /></div>
        </Container>
      </Surface>

      <Surface tone="paper-deep" aria-labelledby="programs-heading">
        <Container>
          <SectionHeading id="programs-heading" eyebrow="Browse by programme" title="Or from where you want to go" intro="The programmes the most cards reach." action={<ArrowLink href="/programs">All {data.programmes.length} programmes</ArrowLink>} />
          <div className="mt-10"><TopPrograms /></div>
        </Container>
      </Surface>

      {lead ? (
        <Surface tone="paper" aria-labelledby="guides-heading">
          <Container>
            <SectionHeading id="guides-heading" eyebrow="Guides" title="Start with a question" intro="Each guide answers one question with ranked picks and what your points become." action={<ArrowLink href="/guides">All guides</ArrowLink>} />
            <div className="mt-12"><GuideCard guide={lead} variant="feature" /></div>
            {rest.length > 0 ? (
              <div className="mt-16 grid gap-x-8 gap-y-14 border-t border-rule pt-12 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((g) => <GuideCard key={g.slug} guide={g} />)}
              </div>
            ) : null}
          </Container>
        </Surface>
      ) : null}
    </GuideShell>
  )
}
