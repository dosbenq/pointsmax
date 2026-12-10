import Link from 'next/link'
import { convert, EXAMPLE_POINTS, formatDate, formatNumberIN, hasRatio, unitWord } from '@/lib/guide/model'
import { cn } from './cn'
import type { GuidePick } from '@/lib/guide/types'
import { CardArt } from './CardArt'
import { ConfidenceTags, Evidence, OfferNote, RatioFigure, SourceSummary, TransferTerms, UpcomingNote } from './TransferFacts'
import { Tag } from './ui'

export function RankBadge({ rank }: { rank: number }) {
  return (
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-g-ink font-text text-[0.8125rem] font-semibold tabular-nums text-g-paper">
      {rank}
    </span>
  )
}

/** "1,00,000 Reward Points become 50,000 miles": the worked example, as a figure. */
export function ExampleFigure({ pick }: { pick: Pick<GuidePick, 'card' | 'transfer'> }) {
  // Disputed rows never get a worked example.
  if (!hasRatio(pick.transfer)) return null
  const out = convert(EXAMPLE_POINTS, pick.transfer)
  const reported = pick.transfer.confidence === 'reported'
  return (
    <div>
      {reported ? <p className="mb-2 font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-ink-muted">If the reported rate holds</p> : null}
      {pick.transfer.upcoming && !reported ? <p className="mb-2 font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-ink-muted">Before {formatDate(pick.transfer.upcoming.effective)}</p> : null}
      <p className={cn('font-display text-g-figure tabular-nums', reported ? 'font-light text-g-ink-soft' : 'text-g-ink')}>{formatNumberIN(out)}</p>
      <p className="mt-2 font-text text-g-small text-g-ink-soft">
        {pick.transfer.program} {unitWord(pick.transfer.programKind, out)} from {formatNumberIN(EXAMPLE_POINTS)} {pick.card.pointsName}
      </p>
    </div>
  )
}

/** One ranked pick in a guide: label, the key facts, the verdict, then the terms and the source. */
export function PickBlock({ pick, heading = 'card' }: { pick: GuidePick; heading?: 'card' | 'program' }) {
  const { card, transfer } = pick
  const cardLink = <Link href={`/cards/${card.slug}`} className="underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">{card.name}</Link>
  const programLink = <Link href={`/programs/${transfer.programSlug}`} className="underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">{transfer.program}</Link>
  return (
    <article id={`pick-${pick.rank}`} className="scroll-mt-8 border-t border-g-ink pt-7">
      <div className="flex flex-wrap items-center gap-3">
        <RankBadge rank={pick.rank} />
        <p className="font-text text-g-eyebrow font-semibold uppercase text-g-accent">{pick.label}</p>
        {pick.bestRatio ? <Tag tone="accent">Best rate in this guide</Tag> : null}
        <ConfidenceTags transfer={transfer} />
      </div>

      <div className="mt-5 flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h3 className="font-display text-g-h2 font-normal text-g-ink [font-variation-settings:'opsz'_96]">
            {heading === 'program' ? (
              <Link href={`/programs/${transfer.programSlug}`} className="hover:text-g-accent-deep">{transfer.program}</Link>
            ) : (
              <Link href={`/cards/${card.slug}`} className="hover:text-g-accent-deep">{card.name}</Link>
            )}
          </h3>
          <p className="mt-2 font-text text-g-small text-g-ink-muted">
            {heading === 'program' ? <>From {cardLink}, {card.bank}</> : <>{card.bank} <span aria-hidden className="mx-1">→</span>{programLink}</>}
          </p>
        </div>
        <CardArt card={card} size="md" className="hidden sm:block" />
      </div>

      <div className={cn('mt-6 grid gap-6 border-y border-g-rule py-6 sm:gap-10', hasRatio(transfer) && 'grid-cols-2')}>
        <ExampleFigure pick={pick} />
        <RatioFigure transfer={transfer} pointsName={card.pointsName} />
      </div>
      {/* An announced change sits right under today's figures, so the two are read together. */}
      <UpcomingNote transfer={transfer} pointsName={card.pointsName} className="mt-4" />

      <p className="mt-6 font-text text-g-body text-g-ink-soft">{pick.body}</p>

      <div className="mt-6 space-y-4">
        <TransferTerms transfer={transfer} />
        <OfferNote transfer={transfer} pointsName={card.pointsName} />
        <SourceSummary transfer={transfer} />
        <Evidence transfer={transfer} cardSlugs={[card.slug]} />
      </div>
    </article>
  )
}
