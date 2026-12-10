import type { ReactNode } from 'react'
import { cn } from './cn'
import { capAmountText, capPeriodWord, capScopeText, capUnit, describeRatio, exampleFor, formatDate, formatNumberIN, hasRatio, hostOf, isAhead, ratioLabel, unitWord, upcomingExample, upcomingRatio, workedExample, type WorkedExample } from '@/lib/guide/model'
import type { Card, Dispute, ProgramKind, Transfer } from '@/lib/guide/types'
import { Detail, LongText, Tag } from './ui'

/** The one-line reason reported rows exist, shown wherever one appears. */
export const REPORTED_EXPLANATION = 'The bank does not publish this where we can read it, so we rely on named trackers.'

/** Labels that say how sure we are. Unverified transfers never reach a page. */
export function ConfidenceTags({ transfer }: { transfer: Transfer }) {
  return (
    <>
      {transfer.confidence === 'official' ? <Tag tone="confirmed">Confirmed</Tag> : null}
      {transfer.confidence === 'official_partial' ? <Tag tone="partial">Partly confirmed</Tag> : null}
      {transfer.confidence === 'reported' ? <Tag tone="reported">Reported</Tag> : null}
      {transfer.confidence === 'disputed' ? <Tag tone="disputed">Sources disagree</Tag> : null}
      {transfer.stale ? <Tag tone="plain">May be out of date</Tag> : null}
      {transfer.offer ? <Tag tone="accent">Intro offer</Tag> : null}
      {transfer.upcoming ? <Tag tone="solid">{changeWord(transfer.upcoming.effective, transfer.upcoming.ratioPoints !== null)}</Tag> : null}
      {transfer.sample ? <Tag tone="sample">Sample</Tag> : null}
    </>
  )
}

function minimumText(min: number | string): string {
  return typeof min === 'number' ? `${formatNumberIN(min)} points` : min
}

/** The limited-period offer rate (Axis IndiGo), shown beside the standard one. */
export function OfferNote({ transfer, pointsName, className }: { transfer: Transfer; pointsName: string; className?: string }) {
  const offer = transfer.offer
  if (!offer) return null
  const ex = workedExample(offer, transfer.capTerms)
  return (
    <p className={cn('rounded-sm bg-g-accent-soft px-3 py-2 font-text text-[0.8125rem] leading-snug text-g-accent-deep', className)}>
      <span className="font-semibold">Introductory offer: {ratioLabel(offer)}</span>
      {' '}({describeRatio({ ...offer, programKind: transfer.programKind }, pointsName)}; {exampleSentence(ex, transfer.programKind, pointsName)}).
      {' '}No end date published; the standard rate shown applies after it ends.
    </p>
  )
}

/**
 * "1,00,000 become 2,00,000 miles", or, when a cap allows less,
 * "up to 30,000 EDGE Miles a year become 60,000 miles (Group A cap, shared by all Group A partners)".
 */
export function exampleSentence(ex: WorkedExample, kind: ProgramKind, pointsName: string): string {
  const unit = unitWord(kind, ex.out)
  if (!ex.cap) return `${formatNumberIN(ex.points)} become ${formatNumberIN(ex.out)} ${unit}`
  const amount = ex.cap.counts === 'card_points'
    ? capAmountText(ex.cap, pointsName).replace(/^Up to/, 'up to')
    : `up to ${formatNumberIN(ex.points)} ${pointsName} ${capPeriodWord(ex.cap.period)} (the programme takes at most ${formatNumberIN(ex.cap.amount)} ${capUnit(ex.cap, pointsName)} ${capPeriodWord(ex.cap.period)})`
  return `${amount} become ${formatNumberIN(ex.out)} ${unit} (${capScopeText(ex.cap).replace(/^(?!Group )./, (c) => c.toLowerCase())})`
}

/** The terms a reader needs before transferring, as thin-ruled rows. */
export type TermKey = 'cap' | 'transferTime' | 'minTransfer' | 'fee'

/**
 * Terms that are the same on every row of a list (Atlas's minimum and fee, say),
 * so a page can state them once above the list instead of on every row.
 */
export function sharedTerms(transfers: Transfer[]): { key: TermKey; label: string; value: string }[] {
  if (transfers.length < 3) return []
  const read = (t: Transfer, key: TermKey) => (key === 'minTransfer' ? (t.minTransfer === null ? null : minimumText(t.minTransfer)) : t[key])
  const terms: [TermKey, string][] = [['minTransfer', 'Minimum'], ['fee', 'Fee'], ['transferTime', 'Arrives'], ['cap', 'Cap']]
  return terms.flatMap(([key, label]) => {
    const first = read(transfers[0], key)
    return first && transfers.every((t) => read(t, key) === first) ? [{ key, label, value: first }] : []
  })
}

/** "Group A partner. Introductory offer ..." without the group sentence, which the row shows as a label. */
function conditionsWithoutGroup(t: Transfer): string | null {
  if (!t.conditions) return null
  const rest = t.group ? t.conditions.replace(/^Group [AB] partner\.\s*/, '') : t.conditions
  return rest.trim() === '' ? null : rest
}

function Term({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn('min-w-0', wide && 'sm:col-span-2')}>
      <dt className="font-text text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-g-ink-muted">{label}</dt>
      <dd className="mt-0.5 font-text text-g-small text-g-ink [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

/** Each side of a disagreement with its sources, dates and their own words (or what their page shows). */
export function SourceSides({ sides, heading, className }: { sides: Dispute['sides']; heading?: string; className?: string }) {
  return (
    <div className={cn('space-y-4', className)}>
      {heading ? <p className="font-text text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-g-ink-muted">{heading}</p> : null}
      {sides.map((side) => (
        <div key={side.label}>
          <p className="font-text text-[0.8125rem] font-semibold text-g-ink">{side.label}</p>
          <ul className="mt-1.5 space-y-2 font-text text-[0.8125rem] text-g-ink-soft">
            {side.claims.map((c) => (
              <li key={`${c.url}-${c.date}`} className="[overflow-wrap:anywhere]">
                <a href={c.url} rel="noopener" className="underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">{c.source_name}</a>
                <span className="text-g-ink-muted">, {c.date_is === 'checked' ? 'checked ' : ''}{formatDate(c.date)}</span>
                {c.quote ? <span className="block italic text-g-ink-soft">“{c.quote}”</span> : null}
                {c.note ? <span className="block text-g-ink-muted">{c.note}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

/** Who says what about this row, when sources disagree or a source adds a caveat. */
export function DisputeSides({ transfer, className }: { transfer: Transfer; className?: string }) {
  if (!transfer.dispute) return null
  return <SourceSides sides={transfer.dispute.sides} heading={transfer.confidence === 'disputed' ? 'What each side says' : 'Other sources'} className={className} />
}

/** A card's availability as sources report it, with the tier tag and who says so. */
export function CardStatusNote({ card, className }: { card: Card; className?: string }) {
  const st = card.status
  if (!st) return null
  return (
    <div className={cn('border-l-2 border-g-rule-strong bg-g-paper-deep/60 px-4 py-3', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Tag tone={st.confidence === 'reported' ? 'reported' : 'disputed'}>{st.confidence === 'reported' ? 'Reported' : 'Sources disagree'}</Tag>
        <span className="font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-ink-muted">Card availability</span>
      </div>
      <p className="mt-2 font-text text-g-small text-g-ink">{st.text}</p>
      <details className="group/st mt-1">
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 font-text text-[0.8125rem] font-semibold text-g-accent-deep [&::-webkit-details-marker]:hidden">
          <span aria-hidden className="inline-block transition-transform group-open/st:rotate-90">›</span>
          <span className="underline decoration-g-rule-strong underline-offset-4">Who says so</span>
        </summary>
        <SourceSides sides={st.sources} className="mt-2 pb-1" />
      </details>
    </div>
  )
}

/** The terms as a tight two-column grid, for rows in long lists. Terms in `skip` are stated once above the list. */
export function TransferTerms({ transfer, skip = [] }: { transfer: Transfer; skip?: TermKey[] }) {
  const notStated = <span className="text-g-ink-muted">Not stated</span>
  const conditions = conditionsWithoutGroup(transfer)
  if (transfer.confidence === 'disputed') {
    return (
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        <Term label="What we found" wide><LongText text={transfer.conditions ?? 'Our sources give different terms for this transfer.'} limit={transfer.dispute ? 700 : 160} /></Term>
        {transfer.cap && !skip.includes('cap') ? <Term label="Cap"><LongText text={transfer.cap} /></Term> : null}
      </dl>
    )
  }
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {!skip.includes('cap') ? <Term label="Cap">{transfer.cap ? <LongText text={transfer.cap} limit={120} /> : notStated}</Term> : null}
      {!skip.includes('transferTime') ? <Term label="Arrives">{transfer.transferTime ? <LongText text={transfer.transferTime} limit={100} /> : notStated}</Term> : null}
      {transfer.minTransfer !== null && !skip.includes('minTransfer') ? <Term label="Minimum"><LongText text={minimumText(transfer.minTransfer)} limit={100} /></Term> : null}
      {transfer.fee && !skip.includes('fee') ? <Term label="Fee"><LongText text={transfer.fee} limit={100} /></Term> : null}
      {conditions ? <Term label="Conditions" wide><LongText text={conditions} limit={160} /></Term> : null}
    </dl>
  )
}

export function TransferDetails({ transfer, compact = false }: { transfer: Transfer; compact?: boolean }) {
  const notStated = <span className="text-g-ink-muted">Not stated</span>
  if (transfer.confidence === 'disputed') {
    return (
      <dl>
        <Detail label="What we found"><LongText text={transfer.conditions ?? 'Our sources give different terms for this transfer.'} limit={compact ? 160 : 240} /></Detail>
        {transfer.minTransfer !== null ? <Detail label="Minimum"><LongText text={minimumText(transfer.minTransfer)} limit={120} /></Detail> : null}
        {transfer.cap ? <Detail label="Cap"><LongText text={transfer.cap} /></Detail> : null}
      </dl>
    )
  }
  return (
    <dl>
      <Detail label="Cap">{transfer.cap ? <LongText text={transfer.cap} /> : notStated}</Detail>
      <Detail label="Arrives">{transfer.transferTime ? <LongText text={transfer.transferTime} limit={120} /> : notStated}</Detail>
      {transfer.minTransfer !== null ? <Detail label="Minimum"><LongText text={minimumText(transfer.minTransfer)} limit={120} /></Detail> : null}
      {transfer.fee ? <Detail label="Fee"><LongText text={transfer.fee} limit={120} /></Detail> : null}
      {transfer.conditions ? <Detail label="Conditions"><LongText text={transfer.conditions} limit={compact ? 140 : 180} /></Detail> : null}
    </dl>
  )
}

const linkClass = 'font-semibold text-g-ink underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent'

function isThirdParty(t: Transfer) {
  return t.confidence === 'reported' || t.confidence === 'disputed'
}

/**
 * One line saying where the fact comes from: the bank's page and our checked
 * date, or the tracker, its date and how many others agree.
 */
export function SourceSummary({ transfer, className }: { transfer: Transfer; className?: string }) {
  const others = transfer.corroborating.length
  return (
    <p className={cn('font-text text-[0.8125rem] leading-relaxed text-g-ink-muted [overflow-wrap:anywhere]', className)}>
      {isThirdParty(transfer) ? (
        <>
          {transfer.confidence === 'disputed' ? 'Sources compared: ' : null}
          <a href={transfer.sourceUrl} rel="noopener" className={linkClass}>
            {transfer.confidence === 'disputed' ? '' : 'Reported by '}{transfer.sourceName ?? hostOf(transfer.sourceUrl)}
          </a>
          {transfer.sourceDate ? <>, {formatDate(transfer.sourceDate)}</> : null}
          {others > 0 ? <> and {others} {others === 1 ? 'other source' : 'other sources'}</> : null}
        </>
      ) : (
        <>
          <a href={transfer.sourceUrl} rel="noopener" className={linkClass}>
            {transfer.sourceName ?? 'The bank'}&apos;s own site
          </a>
          <span className="text-g-ink-muted"> ({hostOf(transfer.sourceUrl)})</span>
        </>
      )}
      <span aria-hidden className="mx-1.5">·</span>
      Checked <time dateTime={transfer.checkedOn}>{formatDate(transfer.checkedOn)}</time>
    </p>
  )
}

// Axis quotes are a row of its partner table: "Program Partner Name | Burgundy ... || IndiGo BluChip | 5:4 | ...".
// The column for each card, so the reader's own column can be highlighted.
const AXIS_COLUMNS: Record<string, string> = {
  'axis-burgundy-private': 'Burgundy Pvt The One Metal Credit Card',
  'axis-magnus-for-burgundy': 'Magnus for Burgundy Credit Card',
  'axis-magnus': 'Reserve, Magnus Credit Cards',
  'axis-reserve': 'Reserve, Magnus Credit Cards',
  'axis-select': 'Select, Privilege, Rewards Credit Cards',
  'axis-privilege': 'Select, Privilege, Rewards Credit Cards',
  'axis-rewards': 'Select, Privilege, Rewards Credit Cards',
  'axis-other-eligible-cards': 'All Eligible Debit/Other Credit Cards',
  'axis-olympus': 'Olympus Credit Card',
  'axis-atlas': 'Atlas Credit Card',
  'axis-horizon': 'Horizon Credit Card',
  'axis-indianoil-premium': 'IndianOil Axis Bank Premium(IOCL) Credit Card',
}

/** Splits a table-row quote into header/value pairs, or null when the quote is prose. */
export function parseTableQuote(quote: string): { title: string; rows: [string, string][] } | null {
  const halves = quote.split('||')
  if (halves.length !== 2) return null
  const head = halves[0].split('|').map((s) => s.trim())
  const values = halves[1].split('|').map((s) => s.trim())
  if (head.length !== values.length || head.length < 3) return null
  return { title: values[0], rows: head.slice(1).map((h, i) => [h, values[i + 1]] as [string, string]) }
}

/** The exact words we relied on. Table rows are laid out as a table; nothing is reworded. */
export function QuoteBlock({ quote, cardSlugs, label }: { quote: string; cardSlugs: string[]; label: string }) {
  const table = parseTableQuote(quote)
  if (table) {
    const mine = new Set(cardSlugs.map((s) => AXIS_COLUMNS[s]).filter(Boolean))
    return (
      <figure>
        <figcaption className="font-text text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-g-ink-muted">{label}: row for {table.title}</figcaption>
        <table className="mt-2 w-full border-collapse font-text text-[0.8125rem]">
          <tbody>
            {table.rows.map(([head, value]) => (
              <tr key={head} className={cn('border-t border-g-rule', mine.has(head) && 'bg-g-accent-soft font-semibold text-g-ink')}>
                <th scope="row" className="py-1.5 pr-3 text-left font-normal text-g-ink-soft">{head}</th>
                <td className="py-1.5 text-right tabular-nums">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
    )
  }
  return (
    <figure>
      <figcaption className="font-text text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-g-ink-muted">{label}</figcaption>
      <blockquote className="mt-2 whitespace-pre-line border-l-2 border-g-accent/60 pl-3 font-display text-[0.9375rem] italic leading-snug text-g-ink-soft [font-variation-settings:'opsz'_24] [overflow-wrap:anywhere]">
        <LongText text={`“${quote}”`} limit={320} />
      </blockquote>
    </figure>
  )
}

/** The quote, the other sources and the notes behind a row, laid out open. */
export function EvidenceBody({ transfer, cardSlugs, className }: { transfer: Transfer; cardSlugs: string[]; className?: string }) {
  const thirdParty = isThirdParty(transfer)
  const disputed = transfer.confidence === 'disputed' && transfer.dispute !== null
  return (
    <div className={cn('space-y-5', className)}>
      {/* Where sources disagree, both sides come first; the row's own source is one of them. */}
      {disputed ? <DisputeSides transfer={transfer} /> : null}
      {transfer.sourceQuote && !(disputed && transfer.dispute?.sides.some((sd) => sd.claims.some((c) => c.quote === transfer.sourceQuote))) ? (
        <QuoteBlock quote={transfer.sourceQuote} cardSlugs={cardSlugs} label={disputed ? `From ${transfer.sourceName ?? 'the source'}, one side` : thirdParty ? `From ${transfer.sourceName ?? 'the tracker'}` : `${transfer.sourceName ?? 'The bank'}, as published`} />
      ) : null}
      {transfer.offer?.sourceQuote ? (
        <QuoteBlock quote={transfer.offer.sourceQuote} cardSlugs={cardSlugs} label="The introductory offer, as published" />
      ) : null}
      {transfer.corroborating.length > 0 ? (
        <div>
          <p className="font-text text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-g-ink-muted">{disputed ? 'Also reported by, on the same side' : thirdParty ? 'Also reported by' : 'Trackers that agree'}</p>
          <ul className="mt-2 space-y-1.5 font-text text-[0.8125rem] text-g-ink-soft">
            {transfer.corroborating.map((s, i) => (
              <li key={`${s.url}-${i}`} className="[overflow-wrap:anywhere]">
                <a href={s.url} rel="noopener" className="underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">{s.name}</a>
                {s.date ? <span className="text-g-ink-muted">, {formatDate(s.date)}</span> : null}
                {s.quote ? <span className="block text-g-ink-muted"><LongText text={`“${s.quote}”`} limit={140} /></span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {transfer.details ? (
        <div>
          <p className="font-text text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-g-ink-muted">More detail</p>
          <div className="mt-2 font-text text-[0.8125rem] leading-relaxed text-g-ink-soft [overflow-wrap:anywhere]">
            <LongText text={transfer.details} limit={420} />
          </div>
        </div>
      ) : null}
      {!disputed ? <DisputeSides transfer={transfer} /> : null}
      {transfer.programNameInSource && transfer.programNameInSource !== transfer.program ? (
        <p className="font-text text-[0.8125rem] text-g-ink-muted">The source calls this programme “{transfer.programNameInSource}”.</p>
      ) : null}
      {thirdParty && !disputed ? <p className="font-text text-[0.8125rem] text-g-ink-muted">{REPORTED_EXPLANATION}</p> : null}
    </div>
  )
}

/**
 * Everything behind a row: the quote, the notes and the other sources.
 * Folded by default (a native disclosure: works without JavaScript).
 */
export function Evidence({ transfer, cardSlugs, summary = 'Quote, sources and notes' }: { transfer: Transfer; cardSlugs: string[]; summary?: string }) {
  return (
    <details className="group/ev">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-text text-[0.8125rem] font-semibold text-g-accent-deep [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="inline-block transition-transform group-open/ev:rotate-90">›</span>
        <span className="underline decoration-g-rule-strong underline-offset-4 group-open/ev:hidden">{summary}</span>
        <span className="hidden underline decoration-g-rule-strong underline-offset-4 group-open/ev:inline">Hide the evidence</span>
      </summary>
      <EvidenceBody transfer={transfer} cardSlugs={cardSlugs} className="mt-3 border-l border-g-rule pb-2 pl-4" />
    </details>
  )
}

/** The key number: the rate as a big figure, with the sentence it stands for. Disputed rows get no number. */
export function RatioFigure({ transfer, pointsName, compact = false }: { transfer: Transfer; pointsName: string; compact?: boolean }) {
  if (transfer.confidence === 'disputed') {
    return (
      <div>
        <p className={cn('font-display italic text-g-accent-deep', compact ? 'text-[1.375rem] leading-tight' : 'text-g-h3')}>Sources disagree</p>
        <p className="mt-1.5 font-text text-[0.8125rem] text-g-ink-muted">No single rate to show.</p>
      </div>
    )
  }
  if (!hasRatio(transfer)) {
    return (
      <div>
        <p className={cn('font-display italic text-g-ink-soft', compact ? 'text-[1.375rem] leading-tight' : 'text-g-h3')}>Rate not stated</p>
        <p className="mt-1.5 font-text text-[0.8125rem] text-g-ink-muted">The source confirms the partner but not the rate.</p>
      </div>
    )
  }
  const reported = transfer.confidence === 'reported'
  return (
    <div>
      {!compact ? <p className="mb-2 font-text text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-g-ink-muted">{reported ? 'Reported rate' : 'Rate'}</p> : null}
      <p
        className={cn(
          'whitespace-nowrap font-display tabular-nums',
          compact ? 'text-[1.75rem] leading-none tracking-[-0.02em]' : 'text-g-figure',
          reported ? 'font-light text-g-ink-soft' : 'text-g-ink',
        )}
      >
        {formatNumberIN(transfer.ratioPoints)}
        <span className="mx-[0.18em] text-g-ink-muted/70">:</span>
        {formatNumberIN(transfer.ratioMiles)}
      </p>
      <p className={cn('font-text text-g-ink-soft', compact ? 'mt-1.5 text-[0.8125rem]' : 'mt-2 text-g-small')}>{describeRatio(transfer, pointsName)}</p>
    </div>
  )
}

/**
 * "1,00,000 → 2,00,000 miles", for compact rows. When the row's cap allows
 * less in a year or month, the figure is what the cap allows instead:
 * "Up to 30,000 a year → 60,000 miles", with the cap's scope beneath. The
 * announced figure, if any, follows.
 */
export function ExampleLine({ transfer, className, scope = true }: { transfer: Transfer; className?: string; /** Say which cap limits the figure (off when the section heading already does). */ scope?: boolean }) {
  if (!hasRatio(transfer)) return null
  const ex = exampleFor(transfer)
  const next = upcomingExample(transfer)
  return (
    <div className={cn('font-text text-[0.8125rem] tabular-nums text-g-ink-muted', className)}>
      <p>
        {ex.cap ? <>Up to {formatNumberIN(ex.points)} {capPeriodWord(ex.cap.period)}</> : formatNumberIN(ex.points)}
        {' '}<span aria-label="become">→</span> <span className="font-semibold text-g-ink">{formatNumberIN(ex.out)}</span> {unitWord(transfer.programKind, ex.out)}
      </p>
      {ex.cap && scope ? <p className="mt-0.5 text-[0.75rem] leading-snug">{capScopeText(ex.cap)}</p> : null}
      {next && transfer.upcoming ? (
        <p className="mt-0.5 text-g-accent-deep">
          From {formatDate(transfer.upcoming.effective)}: <span className="font-semibold">{formatNumberIN(next.out)}</span>
          {next.cap && !ex.cap ? <> (up to {formatNumberIN(next.points)} {capPeriodWord(next.cap.period)})</> : null}
        </p>
      ) : null}
    </div>
  )
}

/** "Changes 1 Jan 2027" before the date, "Changed 1 Jan 2027" after it (the build date decides). */
export function changeWord(effective: string, withRate = true): string {
  if (!withRate) return `Notice for ${formatDate(effective)}`
  return `${isAhead(effective) ? 'Changes' : 'Changed'} ${formatDate(effective)}`
}

/**
 * A change the bank has announced for this row: the new rate and cap beside
 * today's, dated, with the notice linked. Where the notice covers the row's
 * group but not clearly this partner, the notice's own words instead of a rate.
 */
export function UpcomingNote({ transfer, pointsName, className, compact = false }: { transfer: Transfer; pointsName: string; className?: string; compact?: boolean }) {
  const u = transfer.upcoming
  if (!u) return null
  const next = upcomingRatio(transfer)
  const ahead = isAhead(u.effective)
  const nextEx = upcomingExample(transfer)
  const notice = <a href={u.sourceUrl} rel="noopener" className="font-semibold text-g-ink underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">The bank&apos;s notice</a>
  if (compact) {
    return (
      <div className={cn('border-l-2 border-g-accent bg-g-accent-soft/60 px-3 py-2 font-text text-[0.8125rem] leading-snug text-g-ink', className)}>
        {next ? (
          <p>
            <span className="font-semibold">{ahead ? 'From' : 'Since'} {formatDate(u.effective)}: {ratioLabel(next)}</span>
            {u.cap ? <>, cap {u.cap}</> : null}. {notice}
          </p>
        ) : (
          <>
            <span className="font-semibold">{ahead ? 'From' : 'Since'} {formatDate(u.effective)}: </span>
            <LongText text={u.note ?? ''} limit={110} />
            <p className="mt-1">{u.cap ? <>Cap from then: {u.cap}. </> : null}{notice}</p>
          </>
        )}
      </div>
    )
  }
  return (
    <div className={cn('border-l-2 border-g-accent bg-g-accent-soft/60 px-3 py-2.5 font-text text-[0.8125rem] leading-snug text-g-ink', className)}>
      {next && nextEx ? (
        <p>
          <span className="font-semibold">{ahead ? 'From' : 'Since'} {formatDate(u.effective)}: {ratioLabel(next)}</span>
          {' '}({describeRatio({ ...next, programKind: transfer.programKind }, pointsName)}; {exampleSentence(nextEx, transfer.programKind, pointsName)}).
          {u.cap ? <> Yearly cap from then: {u.cap}.</> : null}
        </p>
      ) : (
        <p>
          <span className="font-semibold">{ahead ? 'From' : 'Since'} {formatDate(u.effective)}:</span> {u.note}
          {u.cap ? <> Yearly cap from then: {u.cap}.</> : null}
        </p>
      )}
      <p className="mt-1 text-g-ink-muted">
        {notice}
        {!ahead ? <> · The rate above is the one we read before the change; we have not re-checked since.</> : null}
      </p>
    </div>
  )
}
