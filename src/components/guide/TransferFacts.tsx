import { cn } from './cn'
import { describeRatio, formatDate, formatNumberIN, hasRatio, hostOf } from '@/lib/guide/model'
import type { Transfer } from '@/lib/guide/types'
import { Detail, LongText, Tag } from './ui'

/** The one-line reason reported rows exist, shown wherever one appears. */
export const REPORTED_EXPLANATION = 'The bank shows this only after login, so we rely on named trackers.'

/** Labels that say how sure we are. Unverified transfers never reach a page. */
export function ConfidenceTags({ transfer }: { transfer: Transfer }) {
  return (
    <>
      {transfer.confidence === 'official_partial' ? <Tag tone="partial">Partly confirmed</Tag> : null}
      {transfer.confidence === 'reported' ? <Tag tone="reported">Reported</Tag> : null}
      {transfer.confidence === 'disputed' ? <Tag tone="disputed">Sources disagree</Tag> : null}
      {transfer.stale ? <Tag tone="plain">May be out of date</Tag> : null}
      {transfer.sample ? <Tag tone="sample">Sample</Tag> : null}
    </>
  )
}

function minimumText(min: number | string): string {
  return typeof min === 'number' ? `${formatNumberIN(min)} points` : min
}

/** The conditions of one transfer as thin-ruled rows. */
export function TransferDetails({ transfer }: { transfer: Transfer }) {
  const notStated = <span className="text-g-ink-muted">Not stated on the page we read</span>
  if (transfer.confidence === 'disputed') {
    return (
      <dl>
        <Detail label="What we found"><LongText text={transfer.conditions ?? 'Our sources give different terms for this transfer.'} limit={240} /></Detail>
        {transfer.cap ? <Detail label="Cap"><LongText text={transfer.cap} /></Detail> : null}
      </dl>
    )
  }
  return (
    <dl>
      <Detail label="Cap">{transfer.cap ? <LongText text={transfer.cap} /> : notStated}</Detail>
      <Detail label="Transfer time">{transfer.transferTime ? <LongText text={transfer.transferTime} limit={120} /> : notStated}</Detail>
      {transfer.minTransfer !== null ? <Detail label="Minimum"><LongText text={minimumText(transfer.minTransfer)} limit={120} /></Detail> : null}
      {transfer.fee ? <Detail label="Fee"><LongText text={transfer.fee} limit={120} /></Detail> : null}
      {transfer.conditions ? <Detail label="Conditions"><LongText text={transfer.conditions} /></Detail> : null}
    </dl>
  )
}

const linkClass = 'inline-flex min-h-8 items-center font-semibold text-g-ink underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent'

/**
 * Where the fact comes from. Bank pages get a quote, a "Bank's own page" link
 * and our checked date. Reported and disputed rows name the tracker and its
 * date in a quieter style, with the reason we rely on trackers.
 */
export function SourceLine({ transfer }: { transfer: Transfer }) {
  const checked = (
    <>
      Checked on <time dateTime={transfer.checkedOn}>{formatDate(transfer.checkedOn)}</time>
    </>
  )

  if (transfer.confidence === 'reported' || transfer.confidence === 'disputed') {
    const others = transfer.corroborating
    return (
      <div className="border-l-2 border-dashed border-g-rule-strong pl-4 [overflow-wrap:anywhere] font-text text-[0.8125rem] text-g-ink-muted">
        <p>
          <a href={transfer.sourceUrl} rel="noopener" className={linkClass}>
            {transfer.sample ? 'Sample source' : `Reported by ${transfer.sourceName ?? hostOf(transfer.sourceUrl)}`}
            {transfer.sourceDate ? `, ${formatDate(transfer.sourceDate)}` : ''}
          </a>
        </p>
        {transfer.sourceQuote ? <div className="mt-1 italic text-g-ink-soft"><LongText text={`“${transfer.sourceQuote}”`} limit={200} /></div> : null}
        {others.length > 0 ? (
          <p className="mt-1">
            Also reported by{' '}
            {others.map((s, i) => (
              <span key={s.url}>
                {i > 0 ? ', ' : ''}
                <a href={s.url} rel="noopener" className="underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">
                  {s.name}{s.date ? ` (${formatDate(s.date)})` : ''}
                </a>
              </span>
            ))}
          </p>
        ) : null}
        {transfer.sourceNotes ? <div className="mt-1"><LongText text={transfer.sourceNotes} limit={160} /></div> : null}
        <p className="mt-1">{REPORTED_EXPLANATION} {checked}.</p>
      </div>
    )
  }

  return (
    <div className="border-l-2 border-g-accent/70 pl-4 [overflow-wrap:anywhere]">
      <div className="font-display text-[1.0625rem] italic leading-snug text-g-ink-soft [font-variation-settings:'opsz'_24]">
        <LongText text={`“${transfer.sourceQuote ?? ''}”`} limit={200} />
      </div>
      <p className="mt-2 font-text text-[0.8125rem] text-g-ink-muted">
        <a href={transfer.sourceUrl} rel="noopener" className={linkClass}>
          {transfer.sample ? 'Sample source' : `Bank’s own page (${hostOf(transfer.sourceUrl)})`}
        </a>
        <span aria-hidden className="mx-2">·</span>
        {checked}
      </p>
    </div>
  )
}

/** The key number: the rate as a big figure, with the sentence it stands for. Disputed rows get no number. */
export function RatioFigure({ transfer, pointsName, compact = false }: { transfer: Transfer; pointsName: string; compact?: boolean }) {
  if (transfer.confidence === 'disputed') {
    return (
      <div>
        <p className={cn('font-display italic text-g-accent-deep', compact ? 'text-[1.5rem] leading-tight' : 'text-g-h3')}>Sources disagree</p>
        <p className="mt-2 font-text text-g-small text-g-ink-muted">No single rate to show. See what we found.</p>
      </div>
    )
  }
  if (!hasRatio(transfer)) {
    return (
      <div>
        <p className={cn('font-display italic text-g-ink-soft', compact ? 'text-[1.5rem] leading-tight' : 'text-g-h3')}>Rate not stated</p>
        <p className="mt-2 font-text text-g-small text-g-ink-muted">The source confirms the partner but not the rate.</p>
      </div>
    )
  }
  const reported = transfer.confidence === 'reported'
  return (
    <div>
      {reported ? <p className="mb-2 font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-ink-muted">Reported rate</p> : null}
      <p
        className={cn(
          'font-display tabular-nums',
          compact ? 'text-[2rem] leading-none tracking-[-0.02em]' : 'text-g-figure',
          reported ? 'font-light text-g-ink-soft' : 'text-g-ink',
        )}
      >
        {formatNumberIN(transfer.ratioPoints)}
        <span className="mx-[0.18em] text-g-ink-muted/70">:</span>
        {formatNumberIN(transfer.ratioMiles)}
      </p>
      <p className="mt-2 font-text text-g-small text-g-ink-soft">{describeRatio(transfer, pointsName)}</p>
    </div>
  )
}
