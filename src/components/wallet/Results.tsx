'use client'

import Link from 'next/link'
import { useId, useState } from 'react'
import { walletReach, type Holding, type ProgrammeReach, type When } from '@/lib/guide/calc'
import { formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { allianceLabel, arrivalText, limitSentences, minimumTerms, rankReach } from '@/lib/guide/words'
import { Emblem } from '@/components/ui/Emblem'
import { LiveRegion } from '@/components/ui/live-region'
import { StatusMark } from '@/components/ui/StatusMark'

type Filter = 'all' | 'airline' | 'hotel'
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'airline', label: 'Airlines' },
  { id: 'hotel', label: 'Hotels' },
]

const short = (card: string) => data.card(card)?.shortName ?? card

/** "from Axis Atlas at 1 : 2", or "from Axis Atlas at 1 : 2 and HDFC Infinia at 1 : 1". */
function fromLine(r: ProgrammeReach): string {
  const sending = r.contributions.filter((c) => c.miles > 0 && c.result.ratio)
  const list = sending.length ? sending.map((c) => ({ card: c.card, ratio: c.result.ratio! })) : r.best?.ratio ? [{ card: r.best.card, ratio: r.best.ratio }] : []
  return list.length ? `from ${list.map((x) => `${short(x.card)} at ${ratioText(x.ratio).replace(/ /g, '\u00a0')}`).join(' and ')}` : ''
}

function Row({ r, when, today }: { r: ProgrammeReach; when: When; today: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const p = r.programme
  const miles = r.miles ?? 0
  const numbered = r.best !== null
  const quiet = r.routes.filter((x) => x.status !== 'ok')
  const after = when > today ? when : null
  const unclear = !numbered && after !== null && quiet.some((x) => x.status === 'unclear')
  return (
    <li className="wl-row" data-open={open ? 'true' : 'false'}>
      <button type="button" className="wl-row__head" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <Emblem slug={p.slug} size={36} />
        <span className="wl-row__text">
          <span className="wl-row__name">{p.name}</span>
          <span className="wl-row__meta">
            {allianceLabel(p)}
            {numbered ? <> · {fromLine(r)}</> : unclear ? <> · no rate stated from {formatDate(after!)}</> : null}
            {r.tier === 'reported' || (!numbered && !unclear) ? <> <StatusMark tier={r.tier} compact /></> : null}
          </span>
        </span>
        <span className="wl-row__fig">
          {numbered ? (
            <>
              <span key={miles} className="wl-row__num pm-num pm-settle">{formatNumber(miles)}</span>
              <span className="wl-row__unit">{unitWord(p.kind, miles)}</span>
            </>
          ) : null}
        </span>
        <span className="wl-row__chev" aria-hidden />
      </button>
      {open ? (
        <div id={id} className="wl-row__more">
          {r.contributions.map((c) => {
            const card = data.card(c.card)
            const route = data.route(c.card, p.slug)
            if (!card || !route) return null
            const why = limitSentences(data, c.result)
            return (
              <div key={c.card} className="wl-send">
                <p className="wl-send__line">
                  <strong>{card.shortName}</strong>: <span className="pm-num">{formatNumber(c.points)}</span> {card.pointsName} become <span className="pm-num">{formatNumber(c.miles)}</span> {unitWord(p.kind, c.miles)}
                  {c.result.tier === 'reported' ? <> <StatusMark tier="reported" /></> : null}
                </p>
                {why.length ? why.map((w) => <p key={w} className="wl-send__why">{w}</p>) : <p className="wl-send__ok">Nothing held this back.</p>}
                <dl className="wl-terms">
                  <div><dt>Rate</dt><dd className="pm-num">{c.result.ratio ? ratioText(c.result.ratio) : ''}</dd></div>
                  <div><dt>Smallest transfer</dt><dd>{minimumTerms(data, route, c.card)}</dd></div>
                  <div><dt>Arrives</dt><dd>{arrivalText(route.time)}</dd></div>
                </dl>
              </div>
            )
          })}
          {quiet.map((x) => (
            <p key={x.card} className="wl-send__quiet">
              <strong>{short(x.card)}</strong>: {x.status === 'unclear' && after
                ? `the announced change does not say what this programme gets from ${formatDate(after)}, so we show no figure.`
                : 'this route is not confirmed, so we show no figure. Check your bank’s app before you rely on it.'}
            </p>
          ))}
          <p className="wl-row__link"><Link href={`/programs/${p.slug}`} className="pm-link">Every card that transfers to {p.shortName}</Link></p>
        </div>
      ) : null}
    </li>
  )
}

/**
 * Where the points can go: one row per programme the cards reach, the most
 * miles first. A row opens in place to show what each card sends and what
 * held it back. All figures are walletReach() (src/lib/guide/calc/wallet.ts).
 */
export function Results({ holdings, when, today }: { holdings: Holding[]; when: When; today: string }) {
  const [filter, setFilter] = useState<Filter>('all')
  const reach = rankReach(walletReach(data, holdings, when))
  const counts = { all: reach.length, airline: reach.filter((r) => r.programme.kind === 'airline').length, hotel: reach.filter((r) => r.programme.kind === 'hotel').length }
  const rows = filter === 'all' ? reach : reach.filter((r) => r.programme.kind === filter)
  const top = reach.find((r) => r.best)
  const live = top ? `${formatNumber(reach.length)} programmes. The most: ${formatNumber(top.miles ?? 0)} ${unitWord(top.programme.kind, top.miles ?? 0)} in ${top.programme.name}.` : ''
  return (
    <>
      <div className="wl-filter" role="group" aria-label="Show">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className="pm-btn pm-btn--sm pm-btn--quiet" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} disabled={counts[f.id] === 0}>
            {f.label} <span className="pm-num wl-filter__n">{formatNumber(counts[f.id])}</span>
          </button>
        ))}
      </div>
      <LiveRegion text={live} />
      <ul className="wl-rows" aria-label="Programmes, most miles first">
        {rows.map((r) => <Row key={r.programme.slug} r={r} when={when} today={today} />)}
      </ul>
    </>
  )
}
