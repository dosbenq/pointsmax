import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CardArt } from '@/components/guide/CardArt'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { Photo } from '@/components/guide/Photo'
import { RankBadge } from '@/components/guide/PickBlock'
import { REPORTED_EXPLANATION } from '@/components/guide/TransferFacts'
import { TransferRow } from '@/components/guide/TransferRow'
import { Eyebrow, SectionHeading, Wrap } from '@/components/guide/ui'
import { programImage } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'
import {
  bestTransfer,
  convert,
  hasRatio,
  isBankConfirmed,
  EXAMPLE_POINTS,
  formatDate,
  formatNumberIN,
  guidesForProgram,
  latestDate,
  ratioLabel,
  transfersForProgram,
  unitWord,
} from '@/lib/guide/model'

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
    description: `Which Indian credit cards transfer points to ${program.name}, at what rate, best first, with the source for each.`,
    path: `/programs/${slug}`,
    sample: transfersForProgram(model, slug).some((t) => t.sample),
  })
}

export default async function ProgramPage({ params }: Props) {
  const { slug } = await params
  const model = getGuideModel()
  const program = model.programs.find((p) => p.slug === slug)
  if (!program) notFound()

  const transfers = transfersForProgram(model, program.slug)
  const cardsBySlug = new Map(model.cards.map((c) => [c.slug, c]))
  const banks = new Set(transfers.map((t) => cardsBySlug.get(t.cardSlug)?.bankSlug))
  const best = bestTransfer(transfers)
  const cardCount = new Set(transfers.map((t) => t.cardSlug)).size
  const bestCard = best ? cardsBySlug.get(best.cardSlug) : undefined
  const lastChecked = latestDate(transfers.map((t) => t.checkedOn))
  const guides = guidesForProgram(model, program.slug)

  return (
    <GuideShell sample={model.hasSample} current="/programs">
      <Wrap className="pt-8 md:pt-14">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 font-text text-[0.8125rem] text-g-ink-muted">
          <Link href="/programs" className="inline-flex min-h-11 items-center hover:text-g-ink">Programmes</Link>
          <span aria-hidden>/</span>
          <span>{program.kind === 'airline' ? 'Airlines' : 'Hotels'}</span>
        </nav>
        <div className="mt-4 grid gap-8 md:grid-cols-[1.3fr_1fr] md:items-end md:gap-16">
          <div>
            <Eyebrow className="text-g-accent">{program.kind === 'airline' ? 'Airline programme' : 'Hotel programme'}</Eyebrow>
            <h1 className="mt-4 font-display text-g-h1 font-light text-g-ink [font-variation-settings:'opsz'_144]">{program.name}</h1>
          </div>
          <p className="font-text text-g-lead text-g-ink-soft md:pb-2">
            {cardCount} {cardCount === 1 ? 'card' : 'cards'} from {banks.size} {banks.size === 1 ? 'bank' : 'banks'} transfer here.
            {best && bestCard ? <> The best rate confirmed on a bank page is {ratioLabel(best)}, from the {bestCard.name}.</> : null}
          </p>
        </div>
      </Wrap>
      <Wrap className="mt-10 md:mt-14">
        <Photo image={programImage(program)} priority sizes="(min-width: 1280px) 1200px, 100vw" className="aspect-[16/10] md:aspect-[21/9]" />
      </Wrap>

      <section aria-labelledby="ranked" className="mt-16 md:mt-24">
        <Wrap>
          <SectionHeading
            id="ranked"
            eyebrow="Best rate first"
            title={`Cards that feed ${program.name}`}
            intro={
              <>
                {lastChecked ? <>Checked against each bank&apos;s own page. Most recent check {formatDate(lastChecked)}.</> : null}
                {transfers.some((t) => !isBankConfirmed(t)) ? <> Rows marked Reported or Sources disagree come after the bank-confirmed ones: {REPORTED_EXPLANATION.toLowerCase()}</> : null}
              </>
            }
          />
          <ol className="mt-8">
            {transfers.map((t, i) => {
              const card = cardsBySlug.get(t.cardSlug)
              if (!card) return null
              const out = hasRatio(t) ? convert(EXAMPLE_POINTS, t) : 0
              return (
                <TransferRow
                  key={t.id}
                  transfer={t}
                  pointsName={card.pointsName}
                  title={card.name}
                  href={`/cards/${card.slug}`}
                  lead={<div className="flex flex-col items-start gap-3"><RankBadge rank={i + 1} /><CardArt card={card} size="sm" className="hidden sm:block" /></div>}
                  subtitle={
                    <>
                      {card.bank}
                      {hasRatio(t) ? (
                        <><span aria-hidden className="mx-1.5">·</span>{t.confidence === 'reported' ? 'Reported: ' : ''}{formatNumberIN(EXAMPLE_POINTS)} points → {formatNumberIN(out)} {unitWord(t.programKind, out)}</>
                      ) : null}
                    </>
                  }
                />
              )
            })}
          </ol>
        </Wrap>
      </section>

      {guides.length > 0 ? (
        <section aria-label="Guides for this programme" className="mt-24">
          <Wrap>
            <SectionHeading eyebrow="Guides" title={`Guides that include ${program.name}`} />
            <ul className="mt-4 divide-y divide-g-rule">
              {guides.map((g) => <li key={g.slug}><GuideCard guide={g} variant="row" /></li>)}
            </ul>
          </Wrap>
        </section>
      ) : null}
    </GuideShell>
  )
}
