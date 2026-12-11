'use client'

import Link from 'next/link'
import { useState } from 'react'
import { allianceOf, perPoint, termsAt, transfer, type Route } from '@/lib/guide/calc'
import { daysBetween, daysText, formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useToday } from '@/lib/hooks/use-today'
import { arrivalText, limitTerms } from '@/lib/guide/words'
import { changesAhead, effectiveWhen } from '@/components/wallet/model'
import { PointsField } from '@/components/wallet/PointsField'
import { Emblem } from '@/components/ui/Emblem'
import { LiveRegion } from '@/components/ui/live-region'
import { StatusMark } from '@/components/ui/StatusMark'

const PICK_GROUPS = ['Star Alliance', 'oneworld', 'SkyTeam', 'Hotels'] as const
type PickGroup = (typeof PICK_GROUPS)[number] | 'Other airlines'

/**
 * "Where {points} go", short: the best programme in each airline alliance and
 * the best hotel programme, with a points field that fills the "You get"
 * column (transfer(), within every limit). One "All N programmes" control opens
 * the full list in place. An announced change adds one notice with a Today /
 * From switch.
 */
export function CardRoutes({ card }: { card: string }) {
  const c = data.card(card)!
  const today = useToday()
  const [chosen, setChosen] = useState<'today' | string>('today')
  const [points, setPoints] = useState<number | null>(null)
  const [all, setAll] = useState(false)
  const when = effectiveWhen(chosen, today)
  const ahead = changesAhead(data, [card], today)

  const rows = data.routesForCard(card).map((route: Route) => {
    const t = termsAt(data, route, when)
    const result = points && t.status === 'ok' ? transfer(data, card, route.programme, points, when) : null
    return { route, programme: data.programme(route.programme)!, t, result }
  })
  rows.sort((a, b) => {
    const ok = (x: typeof a) => (x.t.status === 'ok' ? 0 : 1)
    return ok(a) - ok(b) || (b.result?.miles ?? 0) - (a.result?.miles ?? 0) || (b.t.ratio ? perPoint(b.t.ratio) : 0) - (a.t.ratio ? perPoint(a.t.ratio) : 0) || a.programme.name.localeCompare(b.programme.name)
  })
  // The best route in each alliance and the best hotel programme (another airline only when that leaves fewer than three).
  const groupOf = (r: (typeof rows)[number]): PickGroup => (r.programme.kind === 'hotel' ? 'Hotels' : (allianceOf(r.programme) as PickGroup | null) ?? 'Other airlines')
  // Picked by rate, not by the typed points, so the short list does not change under the reader's fingers.
  const byRate = [...rows].sort((a, b) => (b.t.ratio ? perPoint(b.t.ratio) : 0) - (a.t.ratio ? perPoint(a.t.ratio) : 0) || a.programme.name.localeCompare(b.programme.name))
  const picks = new Map<string, PickGroup>()
  for (const g of PICK_GROUPS) {
    const best = byRate.find((r) => r.t.status === 'ok' && groupOf(r) === g)
    if (best) picks.set(best.route.id, g)
  }
  if (picks.size < 3) {
    for (const r of byRate) {
      if (picks.size >= 3) break
      if (r.t.status === 'ok' && !picks.has(r.route.id)) picks.set(r.route.id, groupOf(r))
    }
  }
  const short = picks.size > 0 && picks.size < rows.length
  const shown = all || !short ? rows : rows.filter((r) => picks.has(r.route.id))
  const top = rows[0]?.result
  const live = top && points ? `${formatNumber(top.miles)} ${unitWord(rows[0].programme.kind, top.miles)} in ${rows[0].programme.name}, the most.` : ''

  return (
    <>
      {ahead.length ? (
        <div className="cp-change pm-notice pm-notice--warn">
          <p>Rates change on <time dateTime={ahead[0].date}>{formatDate(ahead[0].date)}</time>, {daysText(daysBetween(today, ahead[0].date))}.</p>
          <div className="pm-chips" role="group" aria-label="Rates to use">
            {[{ value: 'today', label: 'Today' }, ...ahead.map((a) => ({ value: a.date, label: `From ${formatDate(a.date).replace(/ \d{4}$/, '')}` }))].map((o) => (
              <button key={o.value} type="button" className="pm-btn pm-btn--sm pm-btn--quiet" aria-pressed={(when === today ? 'today' : when) === o.value} onClick={() => setChosen(o.value)}>{o.label}</button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="cp-field">
        <label htmlFor="cp-points" className="pm-fieldlabel">Your {c.pointsName}</label>
        <PointsField id="cp-points" value={points} onChange={setPoints} placeholder="Type your points" />
      </div>
      <LiveRegion text={live} />
      <table className="pm-table cp-table" id="cp-table">
        <thead>
          <tr>
            <th scope="col">Programme</th>
            <th scope="col">Rate</th>
            <th scope="col">Limit</th>
            <th scope="col">Arrives</th>
            <th scope="col" className="pm-table__num">You get</th>
          </tr>
        </thead>
        <tbody>
          {shown.map(({ route, programme: p, t, result }) => (
            <tr key={route.id}>
              <td data-head="">
                <Link href={`/programs/${p.slug}`} className="cp-prog">
                  <Emblem slug={p.slug} size={28} />
                  <span>{p.name}{!all && picks.has(route.id) ? <span className="cp-pick">{picks.get(route.id) === 'Hotels' ? 'Best hotel programme' : picks.get(route.id) === 'Other airlines' ? 'Airline outside the alliances' : `Best in ${picks.get(route.id)}`}</span> : null}</span>
                </Link>
              </td>
              {t.status === 'ok' ? (
                <>
                  <td data-label="Rate"><span className="pm-ratio">{ratioText(t.ratio!)}</span></td>
                  <td data-label="Limit">{limitTerms(data, route, card, when)}</td>
                  <td data-label="Arrives">{arrivalText(route.time)}</td>
                  <td data-label="You get" className="pm-table__num pm-table__big">
                    {result ? <span key={result.miles} className="pm-settle">{formatNumber(result.miles)} <span className="pm-table__sub">{unitWord(p.kind, result.miles)}</span></span> : <span className="pm-muted">–</span>}
                  </td>
                </>
              ) : (
                <td colSpan={4} data-label="Rate">
                  <span>{t.status === 'unclear' ? `No rate stated from ${formatDate(when)}.` : <><StatusMark tier="unconfirmed" /> No figures: we could not confirm this route.</>}</span>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {short ? (
        <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm cp-all" aria-expanded={all} aria-controls="cp-table" onClick={() => setAll(!all)}>
          {all ? `Show the best ${formatNumber(picks.size)} only` : `All ${formatNumber(rows.length)} programmes`}
        </button>
      ) : null}
    </>
  )
}
