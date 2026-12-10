import type { ReactNode } from 'react'
import { allowancesFor, termsAt, transfer, type ClientCard, type MinTerms, type Route, type When } from '@/lib/guide/calc'
import { allowanceScope, allowanceText, describeRatio, formatDate, formatNumber, periodWord, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { StatusMark, UnconfirmedNote } from '../ui/StatusMark'
import { cn } from './cn'

/** "500 EDGE Miles", "2,000 Travel Credits, in steps of 2,000", "at least 3,000 miles arriving". */
export function minimumText(min: MinTerms, pointsName: string): string {
  const parts: string[] = []
  if (min.points !== null) parts.push(`${formatNumber(min.points)} ${pointsName}${min.multipleOf ? `, in steps of ${formatNumber(min.multipleOf)}` : ''}`)
  if (min.programmeUnits !== null) parts.push(`at least ${formatNumber(min.programmeUnits)} miles arriving`)
  return parts.join('; ')
}

/** The rate as a figure: "1 : 2". No number for unconfirmed routes. */
export function RateFigure({ route, when = 'today', className }: { route: Route; when?: When; className?: string }) {
  const t = termsAt(data, route, when)
  if (t.status === 'unconfirmed') return <span className={cn('font-display text-[1.0625rem] italic text-fg-soft', className)}>Unconfirmed</span>
  if (t.status === 'unclear' || !t.ratio) return <span className={cn('font-display text-[1.0625rem] italic text-fg-soft', className)}>Changing</span>
  return (
    <span className={cn('pm-num whitespace-nowrap text-[1.375rem] leading-none', route.tier === 'reported' && 'font-light text-fg-soft', className)}>
      {formatNumber(t.ratio[0])}<span className="mx-[0.16em] text-fg-muted/70">:</span>{formatNumber(t.ratio[1])}
    </span>
  )
}

/**
 * "1,00,000 → 2,00,000 miles", or, when an allowance lets less through,
 * "Up to 30,000 a year → 60,000 miles". Computed by the engine for `points`.
 */
export function ExampleLine({ route, card, points = EXAMPLE_POINTS, when = 'today', className }: { route: Route; card: ClientCard; points?: number; when?: When; className?: string }) {
  const r = transfer(data, card.slug, route.programme, points, when)
  if (r.status !== 'ok') return null
  const cap = r.limits.find((l) => l.kind === 'allowance')
  const allowance = cap && cap.kind === 'allowance' ? r.allowances.find((a) => a.allowance.id === cap.allowanceId)?.allowance : undefined
  const next = route.change && when === 'today' ? transfer(data, card.slug, route.programme, points, route.change.effective) : null
  return (
    <div className={cn('text-[0.8125rem] tabular-nums text-fg-muted', className)}>
      <p>
        {allowance ? <>Up to {formatNumber(r.pointsUsed)} {periodWord(allowance.period)}</> : formatNumber(r.pointsUsed)}
        {' '}<span aria-label="become">→</span> <span className="font-semibold text-fg">{formatNumber(r.miles)}</span> {unitWord(route.kind, r.miles)}
      </p>
      {next && route.change ? (
        <p className="mt-0.5 text-accent">
          From {formatDate(route.change.effective)}: {next.status === 'ok' ? <span className="font-semibold">{formatNumber(next.miles)}</span> : 'the notice does not name this partner'}
        </p>
      ) : null}
    </div>
  )
}

function Term({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn('min-w-0', wide && 'sm:col-span-2')}>
      <dt className="pm-label">{label}</dt>
      <dd className="mt-1 text-[0.875rem] text-fg [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

/** The terms a reader needs before transferring: caps, minimum, fee, arrival, offer, announced change. */
export function RouteTerms({ route, card, when = 'today' }: { route: Route; card: ClientCard; when?: When }) {
  const t = termsAt(data, route, when)
  if (t.status === 'unconfirmed') return <UnconfirmedNote />
  const allowances = allowancesFor(route, card.slug, t.caps)
  const perTxn = (t.caps ?? []).filter((c) => c.period === 'transaction')
  const notStated = <span className="text-fg-muted">Not stated</span>
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      <Term label="Cap">
        {t.caps === null ? notStated : t.caps.length === 0 ? 'No maximum' : (
          <span className="grid gap-1">
            {allowances.map((a) => <span key={a.id}><span className="font-semibold">{allowanceText(a, card.pointsName)}</span>. {allowanceScope(a)}.</span>)}
            {perTxn.map((c, i) => <span key={i}>{formatNumber(c.amount)} {card.pointsName} per transfer</span>)}
          </span>
        )}
      </Term>
      <Term label="Arrives">{route.time ?? notStated}</Term>
      {route.min ? <Term label="Minimum">{minimumText(route.min, card.pointsName)}</Term> : null}
      {route.fee ? <Term label="Fee">{route.fee}</Term> : null}
      {route.offer ? <Term label="Introductory offer" wide>{ratioText(route.offer)} ({describeRatio(route.offer, card.pointsName, route.kind)}). No end date published; the rate above applies after it ends.</Term> : null}
      {route.change ? (
        <Term label={`From ${formatDate(route.change.effective)}`} wide>
          {route.change.ratio
            ? <>{ratioText(route.change.ratio)}: {describeRatio(route.change.ratio, card.pointsName, route.kind)}, under the bank&apos;s announced change.</>
            : <>The bank&apos;s announced change sets a new rate for Group {route.group} partners without naming them, so we show no new rate for this one.</>}
        </Term>
      ) : null}
    </dl>
  )
}

/**
 * One route as a compact row: who, the rate, what one lakh points becomes
 * within the caps, the marker, and the terms folded under it (a native
 * disclosure, so it works without JavaScript). No sources: see /how-we-check.
 */
export function RouteRow({ route, card, title, subtitle, lead, id }: { route: Route; card: ClientCard; title: ReactNode; subtitle?: ReactNode; lead?: ReactNode; id?: string }) {
  const numbered = route.tier !== 'unconfirmed'
  return (
    <li id={id} className="scroll-mt-24 border-t border-rule first:border-t-0">
      <details className="group/row">
        <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 py-4 transition-colors hover:bg-fg/[0.03] [&::-webkit-details-marker]:hidden md:grid-cols-[minmax(0,1.3fr)_8rem_minmax(0,1.2fr)_1.25rem] md:items-center md:gap-x-6">
          <div className="flex min-w-0 items-center gap-3">
            {lead}
            <div className="min-w-0">
              <h3 className="font-display text-[1.125rem] font-normal leading-snug text-fg md:text-[1.1875rem]">{title}</h3>
              {subtitle ? <div className="mt-0.5 text-[0.75rem] text-fg-muted">{subtitle}</div> : null}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 md:justify-start">
            <RateFigure route={route} />
            <StatusMark tier={route.tier === 'reported' ? 'reported' : null} compact />
          </div>
          {numbered ? <ExampleLine route={route} card={card} className="col-span-2 md:col-span-1" /> : <p className="col-span-2 text-[0.8125rem] text-fg-muted md:col-span-1">No figure: we could not confirm this route</p>}
          <span aria-hidden className="hidden text-right text-[1rem] leading-none text-accent transition-transform duration-2 group-open/row:rotate-90 md:block">›</span>
        </summary>
        <div className="pb-6 pt-1">
          <RouteTerms route={route} card={card} />
        </div>
      </details>
    </li>
  )
}
