import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Fragment } from 'react'
import { CardArt } from '@/components/guide/CardArt'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { Photo } from '@/components/guide/Photo'
import { TierTag } from '@/components/guide/TierTag'
import { REPORTED_EXPLANATION } from '@/components/guide/TransferFacts'
import { JumpList, TransferRow } from '@/components/guide/TransferRow'
import { Eyebrow, joinNames, plural, SectionHeading, Wrap } from '@/components/guide/ui'
import { programImage } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'
import {
  bestByTier,
  formatDate,
  groupByRow,
  guidesForProgram,
  isAhead,
  isBankConfirmed,
  latestDate,
  ratioLabel,
  tierOf,
  transfersForProgram,
} from '@/lib/guide/model'
import type { Card } from '@/lib/guide/types'

export const dynamicParams = false

export function generateStaticParams() {
  return getGuideModel().programs.map((p) => ({ slug: p.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const model = getGuideModel()
  const program = model.programs.find((p) => p.slug === slug)
  if (!program) return {}
  return guideMetadata({
    title: `Indian cards that transfer to ${program.name} | PointsMax`,
    description: `Which Indian credit cards transfer points to ${program.name}, at what rate, bank-confirmed routes first, with the source for each.`,
    path: `/programs/${slug}`,
    sample: transfersForProgram(model, slug).some((t) => t.sample),
  })
}

const TIERS = [
  { tier: 0, title: 'On the bank’s own site', intro: 'Best rate first. Rows tagged Confirmed are settled on the bank’s site; Partly confirmed rows are there with a condition we could not settle; open the row to see which.' },
  { tier: 1, title: 'Reported by trackers', intro: REPORTED_EXPLANATION },
  { tier: 2, title: 'Sources disagree', intro: 'Each row says what each side reports, with dates and links, and shows no rate, because the sources do not agree on one (in some cases, on whether the route exists at all).' },
] as const

/** "Axis Magnus and Axis Reserve", "Amex Platinum, Gold and 5 more". */
function CardNames({ cards }: { cards: Card[] }) {
  return (
    <>
      {cards.map((c, i) => (
        <Fragment key={c.slug}>
          {i > 0 ? (i === cards.length - 1 ? ' and ' : ', ') : null}
          <Link href={`/cards/${c.slug}`} className="hover:text-g-accent-deep">{c.name}</Link>
        </Fragment>
      ))}
    </>
  )
}

export default async function ProgramPage({ params }: Props) {
  const { slug } = await params
  const model = getGuideModel()
  const program = model.programs.find((p) => p.slug === slug)
  if (!program) notFound()

  const transfers = transfersForProgram(model, program.slug)
  const cardsBySlug = new Map(model.cards.map((c) => [c.slug, c]))
  const banks = new Set(transfers.map((t) => t.bankSlug))
  // "Confirmed" means the Confirmed tier only; otherwise the line names the tier it has.
  const bestTier = bestByTier(transfers)
  const best = bestTier?.transfer ?? null
  const bestCards = best && bestTier ? transfers.filter((t) => t.confidence === bestTier.tier && t.ratioPoints === best.ratioPoints && t.ratioMiles === best.ratioMiles) : []
  const cardCount = new Set(transfers.map((t) => t.cardSlug)).size
  const confirmedCount = new Set(transfers.filter(isBankConfirmed).map((t) => t.cardSlug)).size
  const lastChecked = latestDate(transfers.map((t) => t.checkedOn))
  const guides = guidesForProgram(model, program.slug)
  // Cards that share every term share one row.
  const rows = groupByRow(transfers)
  const tierAnchors = ['confirmed', 'reported', 'disputed'] as const
  const jumps = TIERS.flatMap(({ tier, title }) => {
    const n = rows.filter((r) => tierOf(r[0]) === tier).length
    return n > 0 ? [{ href: `#${tierAnchors[tier]}`, text: tier === 0 ? 'Bank’s own site' : title, count: n }] : []
  })

  return (
    <GuideShell sample={model.hasSample} current="/programs">
      <Wrap className="pt-8 md:pt-14">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 font-text text-[0.8125rem] text-g-ink-muted">
          <Link href="/programs" className="inline-flex min-h-11 items-center hover:text-g-ink">Programmes</Link>
          <span aria-hidden>/</span>
          <Link href={`/programs#${program.kind === 'airline' ? 'airlines' : 'hotels'}`} className="inline-flex min-h-11 items-center hover:text-g-ink">{program.kind === 'airline' ? 'Airlines' : 'Hotels'}</Link>
        </nav>
        <div className="mt-3 grid gap-8 md:grid-cols-[1.3fr_1fr] md:items-end md:gap-16">
          <div>
            <Eyebrow className="text-g-accent">
              {program.operator}
              {program.alliance ? <> · {program.alliance}</> : null}
            </Eyebrow>
            <h1 className="mt-4 font-display text-g-h1 font-light text-g-ink [font-variation-settings:'opsz'_144]">{program.name}</h1>
          </div>
          <div className="font-text text-g-lead text-g-ink-soft md:pb-2">
            <p>
              {cardCount} {cardCount === 1 ? 'card' : 'cards'} from {banks.size} {banks.size === 1 ? 'bank' : 'banks'} transfer here
              {confirmedCount === cardCount ? <>, all with the rate on the bank&apos;s own site.</> : confirmedCount === 0 ? <>, none with the rate on the bank&apos;s own site.</> : <>; {confirmedCount} with the rate on the bank&apos;s own site.</>}
            </p>
            {best && bestTier ? (
              <p className="mt-3">
                Best {bestTier.tier === 'official' ? 'confirmed' : bestTier.tier === 'official_partial' ? 'partly confirmed' : 'reported'} rate: <span className="font-semibold text-g-ink">{ratioLabel(best)}</span>
                <TierTag tier={bestTier.tier} className="mx-2 align-[0.2em]" />
                {best.stale ? <>(may be out of date) </> : null}from{' '}
                {joinNames(bestCards.map((t) => cardsBySlug.get(t.cardSlug)?.name ?? t.cardSlug), 3)}.
                {bestCards.filter((t) => t.upcoming).map((t) => (
                  <span key={t.id} className="mt-2 block font-text text-g-small text-g-accent-deep">
                    {cardsBySlug.get(t.cardSlug)?.name}: rate {isAhead(t.upcoming?.effective ?? '') ? 'changes' : 'changed'} on {formatDate(t.upcoming?.effective ?? '')} under a notice from the bank; see its row below.
                  </span>
                ))}
              </p>
            ) : null}
          </div>
        </div>
      </Wrap>
      <Wrap className="mt-10 md:mt-14">
        <Photo image={programImage(program)} priority sizes="(min-width: 1280px) 1200px, 100vw" className="aspect-[16/9] md:aspect-[21/8]" />
      </Wrap>

      <Wrap className="mt-10 md:mt-12">
        <JumpList items={jumps} label="Routes" />
      </Wrap>

      <div id="cards" className="mt-10 md:mt-14">
        {TIERS.map(({ tier, title, intro }) => {
          const group = rows.filter((r) => tierOf(r[0]) === tier)
          if (group.length === 0) return null
          return (
            <section key={tier} id={tierAnchors[tier]} aria-label={title} className="mt-14 scroll-mt-24 first:mt-0 md:mt-16">
              <Wrap>
                <SectionHeading
                  eyebrow={plural(new Set(group.flat().map((t) => t.cardSlug)).size, 'card', 'cards')}
                  title={title}
                  intro={
                    <>
                      {intro}
                      {tier === 0 && lastChecked ? <> Checked {formatDate(lastChecked)}.</> : null}
                    </>
                  }
                />
                <ul className="mt-6">
                  {group.map((row) => {
                    const t = row[0]
                    const cards = row.map((r) => cardsBySlug.get(r.cardSlug)).filter((c): c is Card => Boolean(c))
                    const lead = cards[0]
                    return (
                      <TransferRow
                        key={t.rowId}
                        transfer={t}
                        pointsName={lead.pointsName}
                        cardSlugs={cards.map((c) => c.slug)}
                        title={<CardNames cards={cards} />}
                        subtitle={<>{lead.bank}{cards.length > 1 ? <> · same terms on all {cards.length} cards</> : null}</>}
                        lead={<CardArt card={lead} size="sm" className="hidden shrink-0 sm:block" />}
                      />
                    )
                  })}
                </ul>
              </Wrap>
            </section>
          )
        })}
      </div>

      {guides.length > 0 ? (
        <section aria-label="Guides for this programme" className="mt-20 md:mt-24">
          <Wrap>
            <SectionHeading eyebrow="Guides" title={`Guides that include ${program.shortName}`} />
            <ul className="mt-4 divide-y divide-g-rule">
              {guides.map((g) => <li key={g.slug}><GuideCard guide={g} variant="row" /></li>)}
            </ul>
          </Wrap>
        </section>
      ) : null}
    </GuideShell>
  )
}
