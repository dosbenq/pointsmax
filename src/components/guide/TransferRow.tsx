import type { ReactNode } from 'react'
import type { Transfer } from '@/lib/guide/types'
import { ConfidenceTags, Evidence, ExampleLine, OfferNote, RatioFigure, SourceSummary, TransferTerms, UpcomingNote, type TermKey } from './TransferFacts'

/**
 * One transfer as a compact row: who it goes to and the tags first, then the
 * rate and what one lakh points becomes, then the terms that limit it and a
 * one-line source. The quote, research notes and other sources are folded.
 * Used on card pages (title = programme) and programme pages (title = cards).
 */
export function TransferRow({
  transfer,
  pointsName,
  title,
  subtitle,
  lead,
  cardSlugs,
  id,
  skip = [],
}: {
  transfer: Transfer
  pointsName: string
  title: ReactNode
  subtitle?: ReactNode
  lead?: ReactNode
  /** The cards this row stands for, so the bank's table can highlight their column. */
  cardSlugs: string[]
  id?: string
  /** Terms stated once above the list, so not repeated on the row. */
  skip?: TermKey[]
}) {
  return (
    <li id={id} className="scroll-mt-24 border-t border-g-rule py-6 first:border-t-0 first:pt-2">
      <div className="grid gap-5 [&>*]:min-w-0 md:grid-cols-[minmax(0,1.1fr)_minmax(10rem,0.75fr)_minmax(0,1.45fr)] md:gap-8">
        <div className="flex gap-4">
          {lead}
          <div className="min-w-0">
            <h3 className="font-display text-[1.375rem] font-normal leading-snug text-g-ink">{title}</h3>
            {subtitle ? <div className="mt-1 font-text text-[0.8125rem] text-g-ink-muted">{subtitle}</div> : null}
            <div className="mt-2.5 flex flex-wrap gap-2 empty:hidden">
              <ConfidenceTags transfer={transfer} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 md:block">
          <RatioFigure transfer={transfer} pointsName={pointsName} compact />
          <ExampleLine transfer={transfer} className="md:mt-2" />
        </div>
        <div className="space-y-3">
          <TransferTerms transfer={transfer} skip={skip} />
          <UpcomingNote transfer={transfer} pointsName={pointsName} compact />
          <OfferNote transfer={transfer} pointsName={pointsName} />
          <SourceSummary transfer={transfer} />
          <Evidence transfer={transfer} cardSlugs={cardSlugs} />
        </div>
      </div>
    </li>
  )
}
