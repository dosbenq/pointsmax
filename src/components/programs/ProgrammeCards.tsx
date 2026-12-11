'use client'

import Link from 'next/link'
import { useState } from 'react'
import { setTarget, useTarget } from './target-store'
import { perPoint, pointsNeeded, termsAt, transfer } from '@/lib/guide/calc'
import { formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { useToday } from '@/lib/hooks/use-today'
import { arrivalText, limitTerms, periodsText } from '@/lib/guide/words'
import { PointsField } from '@/components/wallet/PointsField'
import { CardPic } from '@/components/ui/CardPic'
import { LiveRegion } from '@/components/ui/live-region'
import { StatusMark } from '@/components/ui/StatusMark'

/** Rows shown before "Show all": the reader's own cards always show as well. */
const FIRST_ROWS = 5

/**
 * "Cards that transfer here": one row per card, with an "I need [ ] miles"
 * field that fills "Points needed" (pointsNeeded(), within every limit) and
 * sorts by it. Cards in the reader's wallet come first and say what their
 * balance gets (transfer()). The best few show; the rest are behind one control.
 * A price tapped in the table above fills the field (target-store.ts).
 */
export function ProgrammeCards({ programme }: { programme: string }) {
  const p = data.programme(programme)!
  const unit = unitWord(p.kind)
  const { state, hydrated } = useWallet()
  // The reader's date: a change whose date has passed is in force.
  const today = useToday()
  const target = useTarget()
  const [all, setAll] = useState(false)
  const mine = new Map(hydrated ? state.cards.map((c) => [c.card, c.balance] as const) : [])

  const rows = data.routesForProgramme(programme).flatMap((route) =>
    route.cards.filter((c) => data.card(c)).map((card) => {
      const t = termsAt(data, route, today)
      const need = target && t.status === 'ok' ? pointsNeeded(data, card, programme, target, today) : null
      const balance = mine.get(card)
      const gets = balance && t.status === 'ok' ? transfer(data, card, programme, balance, today) : null
      return { route, card: data.card(card)!, t, need, held: mine.has(card), balance: balance ?? null, gets }
    }),
  )
  const needRank = (r: (typeof rows)[number]) => (r.t.status !== 'ok' ? 3 : r.need ? (r.need.reachable ? 0 : 2) : 1)
  rows.sort((a, b) =>
    Number(b.held) - Number(a.held)
    || needRank(a) - needRank(b)
    || (a.need && b.need ? a.need.pointsNeeded - b.need.pointsNeeded || a.need.periods - b.need.periods : 0)
    || (b.t.ratio ? perPoint(b.t.ratio) : 0) - (a.t.ratio ? perPoint(a.t.ratio) : 0)
    || (a.route.tier === 'confirmed' ? 0 : 1) - (b.route.tier === 'confirmed' ? 0 : 1)
    || a.card.name.localeCompare(b.card.name))
  const best = rows.find((r) => r.need?.reachable)
  const shown = all ? rows : rows.filter((r, i) => i < FIRST_ROWS || r.held)
  const hidden = rows.length - shown.length
  const live = target && best?.need ? `${best.card.shortName} needs the fewest: ${formatNumber(best.need.pointsNeeded)} ${best.card.pointsName}.` : ''

  return (
    <>
      <div className="pp-field">
        <label htmlFor="pp-target" className="pm-fieldlabel">I need</label>
        <div className="pp-field__row">
          <PointsField id="pp-target" value={target} onChange={setTarget} placeholder="Type a number" />
          <span>{unit}</span>
        </div>
      </div>
      <LiveRegion text={live} />
      <table className="pm-table pp-table" {...(hydrated ? { 'data-hydrated': '' } : {})}>
        <thead>
          <tr>
            <th scope="col">Card</th>
            <th scope="col">Rate</th>
            <th scope="col">Limit</th>
            <th scope="col">Arrives</th>
            <th scope="col" className="pm-table__num">Points needed</th>
          </tr>
        </thead>
        <tbody>
          {shown.map(({ route, card, t, need, held, balance, gets }) => (
            <tr key={card.slug} {...(held ? { 'data-mine': '' } : {})}>
              <td data-head="">
                <Link href={`/cards/${card.slug}`} className="pp-card pm-grow">
                  <span className="pp-card__pic"><CardPic card={card} /></span>
                  <span>
                    <span className="pp-card__name">{card.name}</span>
                    {held ? (
                      <span className="pm-table__sub">
                        In your wallet{gets ? <>: your {formatNumber(balance ?? 0)} {card.pointsName} get {formatNumber(gets.miles)} {unitWord(p.kind, gets.miles)}</> : null}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </td>
              {t.status === 'ok' ? (
                <>
                  <td data-label="Rate"><span className="pm-ratio">{ratioText(t.ratio!)}</span></td>
                  <td data-label="Limit">{limitTerms(data, route, card.slug, today)}</td>
                  <td data-label="Arrives">{arrivalText(route.time)}</td>
                  <td data-label="Points needed" className="pm-table__num pm-table__big">
                    {need ? (
                      need.reachable ? (
                        <span key={need.pointsNeeded} className="pm-settle">{formatNumber(need.pointsNeeded)}<span className="pm-table__sub">{card.pointsName}{periodsText(need) ? `, ${periodsText(need)!.toLowerCase()}` : ''}</span></span>
                      ) : <span className="pm-table__sub">Out of reach: the limit is below the smallest transfer</span>
                    ) : <span className="pm-muted">–</span>}
                  </td>
                </>
              ) : (
                <td colSpan={4} data-label="Rate"><span><StatusMark tier="unconfirmed" /> No figures: we could not confirm this route.</span></td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {hidden > 0 || all ? (
        <p className="pp-more">
          <button type="button" className="pm-btn pm-btn--sm pm-btn--quiet" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Show the best few' : `Show ${formatNumber(hidden)} more ${hidden === 1 ? 'card' : 'cards'}`}
          </button>
        </p>
      ) : null}
    </>
  )
}
