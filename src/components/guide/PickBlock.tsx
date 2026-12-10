import Link from 'next/link'
import { capAmountText, capPeriodWord, capScopeText, exampleFor, formatDate, formatNumberIN, hasRatio, unitWord } from '@/lib/guide/model'
import { cn } from './cn'
import type { GuidePick } from '@/lib/guide/types'
import { CardArt } from './CardArt'
import { CardStatusNote, ConfidenceTags, Evidence, OfferNote, RatioFigure, SourceSummary, TransferTerms, UpcomingNote } from './TransferFacts'
import { Tag } from './ui'
import type React from 'react'

/** The rank as a display-face numeral in a dark disc. */
export function RankBadge({ rank }: { rank: number }) {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-g-ink pt-px font-display text-[1.125rem] leading-none tabular-nums text-g-paper [font-variation-settings:'opsz'_36]">
      {rank}
    </span>
  )
}

/** A tiny tracked label over a big figure. */
function FigureLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 font-text text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-g-ink-muted">{children}</p>
}

/**
 * "50,000 miles from 1,00,000 Reward Points": big serif numeral, small sans unit,
 * tiny label above. When the row's cap allows less than one lakh in a year or
 * month, the figure is what the cap allows, and the line under it says which cap.
 */
export function ExampleFigure({ pick }: { pick: Pick<GuidePick, 'card' | 'transfer'> }) {
  // Disputed rows never get a worked example.
  if (!hasRatio(pick.transfer)) return null
  const t = pick.transfer
  const ex = exampleFor(t)
  const reported = t.confidence === 'reported'
  const label = reported
    ? 'If the reported rate holds'
    : t.upcoming && t.upcoming.ratioPoints !== null
      ? `Before ${formatDate(t.upcoming.effective)}`
      : ex.cap
        ? `Most ${capPeriodWord(ex.cap.period)}, within the cap`
        : `From ${formatNumberIN(ex.points)} points`
  return (
    <div>
      <FigureLabel>{label}</FigureLabel>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className={cn('font-display text-g-figure tabular-nums', reported ? 'font-light text-g-ink-soft' : 'text-g-ink')}>{formatNumberIN(ex.out)}</span>
        <span className="font-text text-g-small font-medium text-g-ink-soft">{unitWord(t.programKind, ex.out)}</span>
      </p>
      <p className="mt-2 font-text text-[0.8125rem] text-g-ink-muted">
        {ex.cap ? (
          <>{t.program}, from {capAmountText(ex.cap, pick.card.pointsName).replace(/^Up to/, 'up to')}: {capScopeText(ex.cap).replace(/^(?!Group )./, (c) => c.toLowerCase())}</>
        ) : (
          <>
            {t.program}, from {formatNumberIN(ex.points)} {pick.card.pointsName}
            {t.capTerms === null ? <>, before caps, minimums and fees</> : t.capTerms.length === 0 ? <>; no maximum stated</> : <>, within the cap</>}
          </>
        )}
      </p>
    </div>
  )
}

/** One ranked pick in a guide: label, the key facts, the verdict, then the terms and the source. */
export function PickBlock({ pick, heading = 'card', showStatus = true }: { pick: GuidePick; heading?: 'card' | 'program'; /** Off in a one-card guide, which states the card's status once above the picks. */ showStatus?: boolean }) {
  const { card, transfer } = pick
  const cardLink = <Link href={`/cards/${card.slug}`} className="underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">{card.name}</Link>
  const programLink = <Link href={`/programs/${transfer.programSlug}`} className="underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">{transfer.program}</Link>
  return (
    <article id={`pick-${pick.rank}`} className="scroll-mt-24 border-t border-g-ink">
      <div className="-mx-4 flex flex-wrap items-center gap-3 bg-g-paper-deep px-4 py-3 sm:mx-0">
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
        <CardArt card={card} size="md" className="w-16 sm:w-24" />
      </div>
      {showStatus ? <CardStatusNote card={card} className="mt-4" /> : null}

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
