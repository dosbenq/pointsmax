import Link from 'next/link'
import { transfer, type ClientCard, type Route } from '@/lib/guide/calc'
import { describeRatio, formatDate, formatNumber, periodWord, unitWord } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { BoardingPass, PassField } from '../ui/BoardingPass'
import { CardObject } from '../ui/CardObject'
import { StatusMark, UnconfirmedNote } from '../ui/StatusMark'
import { RateFigure, RouteTerms } from './RouteRow'

/** The rank as a display-face numeral in a dark disc. */
export function RankBadge({ rank }: { rank: number }) {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fg pt-px font-display text-[1.125rem] leading-none tabular-nums text-bg [font-variation-settings:'opsz'_36]">
      {rank}
    </span>
  )
}

export interface PickView {
  rank: number
  label: string
  body: string
  card: ClientCard
  route: Route
  best: boolean
}

/** What one lakh points becomes on this pick, within its caps: the figure for a pass's stub. */
export function PickFigure({ pick }: { pick: PickView }) {
  const r = transfer(data, pick.card.slug, pick.route.programme, EXAMPLE_POINTS)
  if (r.status !== 'ok') return <p className="text-[0.875rem] text-fg-soft">No figure</p>
  const lim = r.limits.find((l) => l.kind === 'allowance')
  const a = lim && lim.kind === 'allowance' ? r.allowances.find((x) => x.allowance.id === lim.allowanceId)?.allowance : undefined
  return (
    <div>
      <p className="pm-label">{a ? `Most ${periodWord(a.period)}` : `From ${formatNumber(EXAMPLE_POINTS)}`}</p>
      <p className="mt-1.5"><span className="pm-num text-num-md">{formatNumber(r.miles)}</span> <span className="text-[0.8125rem] text-fg-soft">{unitWord(pick.route.kind, r.miles)}</span></p>
      <p className="mt-1 text-[0.75rem] text-fg-muted">{a ? `from ${formatNumber(r.pointsUsed)} ${pick.card.pointsName}, the cap` : `from ${formatNumber(r.pointsUsed)} ${pick.card.pointsName}`}</p>
    </div>
  )
}

/** One ranked pick in a guide, as a boarding pass: card to programme, the rate, the terms; the figure on the stub. */
export function PickBlock({ pick, heading = 'card' }: { pick: PickView; heading?: 'card' | 'program' }) {
  const { card, route } = pick
  const programme = data.programme(route.programme)
  const numbered = route.tier !== 'unconfirmed'
  return (
    <div id={`pick-${pick.rank}`} className="scroll-mt-24">
      <BoardingPass
        tone={pick.best ? 'ember' : 'paper'}
        header={
          <>
            <RankBadge rank={pick.rank} />
            <p className="pm-label text-accent">{pick.label}</p>
            {pick.best ? <span className="pm-label rounded-full bg-accent/10 px-2.5 py-1 text-accent">Best rate in this guide</span> : null}
            <StatusMark tier={route.tier} />
          </>
        }
        stub={numbered ? <PickFigure pick={pick} /> : undefined}
      >
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            <h3 className="font-display text-g-h2 font-normal text-fg [font-variation-settings:'opsz'_96]">
              {heading === 'program'
                ? <Link href={`/programs/${route.programme}`} className="hover:text-accent">{programme?.name}</Link>
                : <Link href={`/cards/${card.slug}`} className="hover:text-accent">{card.name}</Link>}
            </h3>
            <p className="mt-2 text-[0.875rem] text-fg-muted">
              {heading === 'program'
                ? <>From <Link href={`/cards/${card.slug}`} className="underline decoration-rule-strong underline-offset-4 hover:text-accent">{card.name}</Link></>
                : <>To <Link href={`/programs/${route.programme}`} className="underline decoration-rule-strong underline-offset-4 hover:text-accent">{programme?.name}</Link></>}
            </p>
          </div>
          <CardObject card={card} size="sm" />
        </div>
        {numbered && route.ratio ? (
          <div className="mt-5 grid gap-6 border-t border-rule pt-5 sm:grid-cols-[auto_1fr] sm:items-end">
            <PassField label="Rate"><RateFigure route={route} className="text-num-md" /></PassField>
            <p className="text-[0.875rem] text-fg-soft">{describeRatio(route.ratio, card.pointsName, route.kind)}{route.change ? <span className="text-accent">. Changes from {formatDate(route.change.effective)}</span> : null}.</p>
          </div>
        ) : <UnconfirmedNote className="mt-5" />}
        <p className="mt-5 text-g-body text-fg-soft">{pick.body}</p>
        <div className="mt-5 border-t border-rule pt-5"><RouteTerms route={route} card={card} /></div>
      </BoardingPass>
    </div>
  )
}
