import type { ReactNode } from 'react'
import { formatNumberIN, hasRatio } from '@/lib/guide/model'
import type { Transfer } from '@/lib/guide/types'
import { cn } from './cn'
import { ConfidenceTags, EvidenceBody, ExampleLine, OfferNote, SourceSummary, TransferTerms, UpcomingNote, type TermKey } from './TransferFacts'

/** "1 : 2" in the compact row; disputed rows and rows with no rate say so instead. */
function RateCell({ transfer }: { transfer: Transfer }) {
  if (transfer.confidence === 'disputed') return <span className="whitespace-nowrap font-display text-[1.0625rem] italic leading-tight text-g-accent-deep">Sources disagree</span>
  if (!hasRatio(transfer)) return <span className="whitespace-nowrap font-display text-[1.0625rem] italic leading-tight text-g-ink-soft">Rate not stated</span>
  return (
    <span className={cn('whitespace-nowrap font-display text-[1.375rem] leading-none tabular-nums tracking-[-0.01em]', transfer.confidence === 'reported' ? 'font-light text-g-ink-soft' : 'text-g-ink')}>
      {formatNumberIN(transfer.ratioPoints)}
      <span className="mx-[0.16em] text-g-ink-muted/70">:</span>
      {formatNumberIN(transfer.ratioMiles)}
    </span>
  )
}

/**
 * One transfer as a compact, scannable row: who it goes to, the rate, what
 * one lakh points becomes within the cap, and the tags. Everything else (cap,
 * minimum, arrival time, conditions, announced change, source and quote) is
 * in the same HTML behind a native disclosure, so it is there for search
 * engines and readers without JavaScript, but folded until asked for.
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
  capScope = true,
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
  /** Say which cap limits the example; off when the section heading states it. */
  capScope?: boolean
}) {
  return (
    <li id={id} className="pm-row scroll-mt-24 border-t border-g-rule first:border-t-0">
      <details className="group/row">
        <summary className="grid cursor-pointer list-none transition-colors hover:bg-g-paper-deep/40 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 py-4 [&::-webkit-details-marker]:hidden md:grid-cols-[minmax(0,1.25fr)_8.5rem_minmax(0,1.15fr)_minmax(0,1fr)_1.25rem] md:items-center md:gap-x-6">
          <div className="flex min-w-0 items-center gap-3">
            {lead}
            <div className="min-w-0">
              <h3 className="font-display text-[1.125rem] font-normal leading-snug text-g-ink md:text-[1.1875rem]">{title}</h3>
              {subtitle ? <div className="mt-0.5 font-text text-[0.75rem] text-g-ink-muted">{subtitle}</div> : null}
            </div>
          </div>
          <div className="text-right md:text-left">
            <RateCell transfer={transfer} />
          </div>
          {hasRatio(transfer) ? (
            <ExampleLine transfer={transfer} scope={capScope} className="col-span-2 md:col-span-1" />
          ) : (
            <p className="col-span-2 font-text text-[0.8125rem] text-g-ink-muted md:col-span-1">No worked example without a single rate</p>
          )}
          {/* Phones: tags and the toggle share one line. Wider screens: each has its own column. */}
          <div className="col-span-2 flex items-center justify-between gap-3 md:contents">
            <div className="flex flex-wrap items-center gap-1.5 empty:hidden">
              <ConfidenceTags transfer={transfer} />
            </div>
            <span aria-hidden className="ml-auto flex shrink-0 items-center gap-1.5 font-text text-[0.75rem] font-semibold text-g-accent-deep md:justify-end">
              <span className="underline decoration-g-rule-strong underline-offset-4 md:sr-only group-open/row:hidden">Details</span>
              <span className="hidden underline decoration-g-rule-strong underline-offset-4 md:sr-only group-open/row:inline">Hide</span>
              <span className="inline-block text-[1rem] leading-none transition-transform duration-200 group-open/row:rotate-90">›</span>
            </span>
          </div>
        </summary>
        <div className="grid gap-6 pb-7 pt-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-10 md:pl-0">
          <div className="space-y-4">
            <TransferTerms transfer={transfer} skip={skip} />
            <UpcomingNote transfer={transfer} pointsName={pointsName} compact />
            <OfferNote transfer={transfer} pointsName={pointsName} />
            <SourceSummary transfer={transfer} />
          </div>
          <EvidenceBody transfer={transfer} cardSlugs={cardSlugs} className="border-l border-g-rule pl-4" />
        </div>
      </details>
    </li>
  )
}

/** "Airlines (12) · Hotels (5)": links to each list on the page, for long pages. */
export function JumpList({ items, label = 'On this page' }: { items: { href: string; text: string; count: number }[]; label?: string }) {
  if (items.length < 2) return null
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-x-1 gap-y-1 border-y border-g-rule py-2.5">
      <span className="mr-2 font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-ink-muted">{label}</span>
      {items.map((i) => (
        <a key={i.href} href={i.href} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 font-text text-[0.8125rem] font-semibold text-g-ink-soft hover:bg-g-paper-deep hover:text-g-ink">
          {i.text}
          <span className="font-normal tabular-nums text-g-ink-muted">{i.count}</span>
        </a>
      ))}
    </nav>
  )
}
