import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CardArt } from '@/components/guide/CardArt'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { Photo } from '@/components/guide/Photo'
import { REPORTED_EXPLANATION } from '@/components/guide/TransferFacts'
import { TransferRow } from '@/components/guide/TransferRow'
import { Eyebrow, SectionHeading, Tag, Wrap } from '@/components/guide/ui'
import { GUIDE_IMAGES } from '@/lib/guide/images'
import { cn } from '@/components/guide/cn'
import { getGuideModel } from '@/lib/guide/load'
import {
  convert,
  EXAMPLE_POINTS,
  exampleTransfers,
  formatDate,
  hasRatio,
  formatNumberIN,
  guidesForCard,
  ratioLabel,
  transfersForCard,
  unitWord,
} from '@/lib/guide/model'

export const dynamicParams = false

export function generateStaticParams() {
  return getGuideModel().cards.map((c) => ({ slug: c.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const card = getGuideModel().cards.find((c) => c.slug === slug)
  if (!card) return {}
  return guideMetadata({
    title: `Where ${card.name} points can go | PointsMax`,
    description: `Every airline and hotel transfer for ${card.name} ${card.pointsName}, with the rate, cap, source and the date we checked.`,
    path: `/cards/${slug}`,
    sample: card.sample,
  })
}

/** Number of different programmes (a card can have two rows for one programme). */
function distinct(list: { programSlug: string }[]) {
  return new Set(list.map((t) => t.programSlug)).size
}

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

export default async function CardPage({ params }: Props) {
  const { slug } = await params
  const model = getGuideModel()
  const card = model.cards.find((c) => c.slug === slug)
  if (!card) notFound()

  const transfers = transfersForCard(model, card.slug)
  const airlines = transfers.filter((t) => t.programKind === 'airline')
  const hotels = transfers.filter((t) => t.programKind === 'hotel')
  const guides = guidesForCard(model, card.slug)
  const examples = exampleTransfers(transfers)
  // Cards with many partners get a tighter example grid.
  const dense = examples.length > 6

  return (
    <GuideShell sample={model.hasSample} current="/cards">
      {/* Hero */}
      <Wrap className="grid gap-10 pt-8 md:grid-cols-12 md:gap-10 md:pt-14">
        <div className="md:col-span-7 lg:col-span-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 font-text text-[0.8125rem] text-g-ink-muted">
            <Link href="/cards" className="inline-flex min-h-11 items-center hover:text-g-ink">Cards</Link>
            <span aria-hidden>/</span>
            <span>{card.bank}</span>
          </nav>
          <h1 className="mt-4 font-display text-g-h1 font-light text-g-ink [font-variation-settings:'opsz'_144]">{card.name}</h1>
          <p className="mt-6 max-w-[34rem] font-text text-g-lead text-g-ink-soft">
            {card.pointsName} from this card move to {count(distinct(transfers), 'programme', 'programmes')}
            {transfers.length > 0 ? <>: {count(distinct(airlines), 'airline', 'airlines')} and {count(distinct(hotels), 'hotel group', 'hotel groups')}</> : null}.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-g-rule pt-4 font-text text-[0.8125rem] text-g-ink-muted">
            <span>Checked on <time dateTime={card.checkedOn}>{formatDate(card.checkedOn)}</time></span>
            <a href={card.cardPageUrl} rel="noopener" className="inline-flex min-h-11 items-center font-semibold text-g-ink underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">
              {card.sample ? 'Sample card page' : `${card.bank} card page`} ↗
            </a>
            {card.sample ? <Tag tone="sample">Sample</Tag> : null}
          </div>
        </div>
        <div className="relative md:col-span-5 lg:col-span-6">
          <Photo image={GUIDE_IMAGES['gate-at-dusk']} priority sizes="(min-width: 768px) 45vw, 100vw" className="aspect-[4/3] md:aspect-[5/4]" />
          <div className="absolute -bottom-6 left-5 md:-bottom-8 md:-left-8">
            <CardArt card={card} size="lg" className="-rotate-3" />
          </div>
        </div>
      </Wrap>

      {/* Worked example */}
      {examples.length > 0 ? (
        <section aria-labelledby="example" className="mt-20 md:mt-28">
          <Wrap>
            <div className="bg-g-ink px-6 py-10 text-g-paper sm:px-10 md:px-14 md:py-14">
              <Eyebrow className="text-[#E9A17F]">Worked example</Eyebrow>
              <h2 id="example" className="mt-4 max-w-[40rem] font-display text-g-h2 font-light [font-variation-settings:'opsz'_96]">
                {formatNumberIN(EXAMPLE_POINTS)} {card.pointsName} become
              </h2>
              <ul className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
                {examples.map((t) => {
                  const out = convert(EXAMPLE_POINTS, t)
                  const reported = t.confidence === 'reported'
                  return (
                    <li key={t.id} className={dense ? 'border-t border-white/15 py-3.5' : 'border-t border-white/15 py-5'}>
                      <p className={cn('font-display font-light tabular-nums', dense ? 'text-[1.75rem] leading-none' : 'text-g-figure', reported && 'text-g-paper/60')}>
                        {formatNumberIN(out)}
                      </p>
                      <p className={cn('font-text text-g-paper/75', dense ? 'mt-1.5 text-[0.8125rem]' : 'mt-2 text-g-small')}>
                        {t.program} {unitWord(t.programKind, out)} <span className="text-g-paper/45">at {ratioLabel(t)}</span>
                        {reported ? <span className="ml-2 rounded-full border border-white/25 px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-paper/70">Reported</span> : null}
                      </p>
                    </li>
                  )
                })}
              </ul>
              <p className="mt-6 max-w-[44rem] font-text text-[0.8125rem] text-g-paper/55">
                Rounded down. Caps, minimums and fees below can change what you actually receive.
                {examples.some((t) => t.confidence === 'reported') ? <> Rows marked Reported: {REPORTED_EXPLANATION.toLowerCase()}</> : null}
                {transfers.some((t) => !hasRatio(t)) ? <> Transfers with no single stated rate are left out.</> : null}
              </p>
            </div>
          </Wrap>
        </section>
      ) : null}

      {/* Transfers */}
      {[{ title: 'Airlines', list: airlines }, { title: 'Hotels', list: hotels }].map(({ title, list }) =>
        list.length === 0 ? null : (
          <section key={title} aria-label={title} className="mt-20 md:mt-24">
            <Wrap>
              <SectionHeading eyebrow={`Where ${card.pointsName} go`} title={title} />
              <ul className="mt-8">
                {list.map((t) => (
                  <TransferRow
                    key={t.id}
                    transfer={t}
                    pointsName={card.pointsName}
                    title={t.program}
                    href={`/programs/${t.programSlug}`}
                    subtitle={title === 'Airlines' ? 'Airline programme' : 'Hotel programme'}
                  />
                ))}
              </ul>
            </Wrap>
          </section>
        ),
      )}

      {transfers.length === 0 ? (
        <Wrap className="mt-16">
          <p className="font-text text-g-body text-g-ink-soft">We have not confirmed any transfers for this card yet.</p>
        </Wrap>
      ) : null}

      {card.notes ? (
        <Wrap className="mt-16">
          <p className="max-w-[44rem] border-l-2 border-g-accent pl-5 font-text text-g-body text-g-ink-soft">{card.notes}</p>
        </Wrap>
      ) : null}

      {guides.length > 0 ? (
        <section aria-label="Guides for this card" className="mt-24">
          <Wrap>
            <SectionHeading eyebrow="Guides" title="Guides that include this card" />
            <ul className="mt-4 divide-y divide-g-rule">
              {guides.map((g) => <li key={g.slug}><GuideCard guide={g} variant="row" /></li>)}
            </ul>
          </Wrap>
        </section>
      ) : null}
    </GuideShell>
  )
}
