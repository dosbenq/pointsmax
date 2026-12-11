'use client'

import Link from 'next/link'
import { useState } from 'react'
import { termsAt } from '@/lib/guide/calc'
import { formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useToday } from '@/lib/hooks/use-today'
import { limitTerms, periodsText } from '@/lib/guide/words'
import { effectiveWhen } from '@/components/wallet/model'
import { PointsField } from '@/components/wallet/PointsField'
import { CardPic } from '@/components/ui/CardPic'
import { Emblem } from '@/components/ui/Emblem'
import { LiveRegion } from '@/components/ui/live-region'
import { StatusMark } from '@/components/ui/StatusMark'
import { reachRows } from './rows'

/** Rows shown before "Show all": the ranking's head is the answer; the tail is there for anyone who holds one of those cards. */
const SHOWN = 8

/**
 * A reach guide's table for one programme: every card that reaches it,
 * ranked by the points a target takes (reachTarget(), within every limit),
 * with the guide's example target filled in and a field to type another. An
 * announced change adds a Today / From switch.
 */
export function ReachTable({ programme, target: example }: { programme: string; target: number }) {
  const p = data.programme(programme)!
  const today = useToday()
  const [target, setTarget] = useState<number | null>(example)
  const [chosen, setChosen] = useState<string>('today')
  const [all, setAll] = useState(false)
  const dates = [...new Set(data.routesForProgramme(programme).map((r) => r.change?.effective).filter((d): d is string => Boolean(d && d > today)))].sort()
  const when = effectiveWhen(chosen, today)
  const rows = target ? reachRows(data, programme, target, when) : []
  const id = `rt-${programme}`
  const top = rows.find((r) => r.need.status === 'ok' && r.need.reachable)
  const live = top && target ? `${data.card(top.cards[0])?.shortName} needs the fewest: ${formatNumber(top.need.pointsNeeded)} ${data.card(top.cards[0])?.pointsName}.` : ''

  return (
    <section aria-labelledby={`${id}-h`} className="gd-live">
      <h2 id={`${id}-h`} className="gd-live__title">
        <Emblem slug={programme} size={32} />
        <Link href={`/programs/${programme}`} className="pm-link">{p.name}</Link>
      </h2>
      <div className="gd-tools">
        <div>
          <label htmlFor={`${id}-t`} className="pm-fieldlabel">I need</label>
          <div className="gd-field">
            <PointsField id={`${id}-t`} value={target} onChange={setTarget} placeholder="Type a number" aria-describedby={`${id}-n`} />
            <span>{unitWord(p.kind)}</span>
          </div>
          <p id={`${id}-n`} className="gd-note">{target === example ? 'An example target, not an award price. Type your own.' : ' '}</p>
        </div>
        {dates.length ? (
          <div className="pm-chips" role="group" aria-label="Rates to use">
            {[{ value: 'today', label: 'Today' }, ...dates.map((d) => ({ value: d, label: `From ${formatDate(d).replace(/ \d{4}$/, '')}` }))].map((o) => (
              <button key={o.value} type="button" className="pm-btn pm-btn--sm pm-btn--quiet" aria-pressed={(when === today ? 'today' : when) === o.value} onClick={() => setChosen(o.value)}>{o.label}</button>
            ))}
          </div>
        ) : null}
      </div>
      <LiveRegion text={live} />
      {target ? (
        <table className="pm-table gd-table">
          <caption className="pm-sr">Cards ranked by the points {formatNumber(target)} {unitWord(p.kind, target)} in {p.name} take</caption>
          <thead>
            <tr>
              <th scope="col">Card</th>
              <th scope="col">Rate</th>
              <th scope="col">Limit</th>
              <th scope="col" className="pm-table__num">Points needed</th>
            </tr>
          </thead>
          <tbody>
            {(all ? rows : rows.slice(0, SHOWN)).map(({ need, route, cards }) => {
              const card = data.card(cards[0])!
              const t = termsAt(data, route, when)
              const others = cards.slice(1).map((c) => data.card(c)?.shortName ?? c)
              return (
                <tr key={route.id}>
                  <td data-head="">
                    <Link href={`/cards/${card.slug}`} className="gd-card pm-grow">
                      <span className="gd-card__pic"><CardPic card={card} /></span>
                      <span>
                        <span className="gd-card__name">{card.name}</span>
                        {others.length ? <span className="pm-table__sub">Also {others.length > 3 ? `${others.slice(0, 3).join(', ')} and ${formatNumber(others.length - 3)} more` : others.join(', ')}</span> : null}
                      </span>
                    </Link>
                  </td>
                  {t.status === 'ok' && need.status === 'ok' ? (
                    <>
                      <td data-label="Rate"><span><span className="pm-num">{ratioText(t.ratio!)}</span>{route.tier === 'reported' ? <> <StatusMark tier="reported" /></> : null}</span></td>
                      <td data-label="Limit">{limitTerms(data, route, card.slug, when)}</td>
                      <td data-label="Points needed" className="pm-table__num pm-table__big">
                        {need.reachable
                          ? <span>{formatNumber(need.pointsNeeded)}<span className="pm-table__sub">{card.pointsName}{periodsText(need) ? `, ${periodsText(need)!.toLowerCase()}` : ''}</span></span>
                          : <span className="pm-table__sub">Out of reach: the limit is below the smallest transfer</span>}
                      </td>
                    </>
                  ) : (
                    <td colSpan={3} data-label="Rate">
                      <span>{t.status === 'unclear' ? `No rate stated from ${formatDate(when)}.` : <><StatusMark tier="unconfirmed" /> No figures: we could not confirm this route.</>}</span>
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      ) : null}
      {target && rows.length > SHOWN ? (
        <button type="button" className="pm-textbtn" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? `Show the first ${formatNumber(SHOWN)}` : `Show all ${formatNumber(rows.length)} routes`}
        </button>
      ) : null}
      {target ? null : <p className="gd-note">Type the {unitWord(p.kind)} you need to rank the cards.</p>}
    </section>
  )
}
