'use client'

import { useMemo } from 'react'
import { HEADLINE_LABEL, changeDates, formatDate, formatNumber, headlineRank, reachCount, transfer, unitWord } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { LiveRegion } from '../ui/live-region'
import { NumberRoll } from '../ui/NumberRoll'
import { PointsInput } from '../ui/PointsInput'
import { StatusMark } from '../ui/StatusMark'
import { WhenSwitch } from '../ui/WhenSwitch'
import { balanceHint, useCardPage } from './CardPageState'

/**
 * The balance control that drives every number on the card page, the
 * today / from-date switch (only when the card has an announced change),
 * and two figures that roll: the most that reaches one airline, and how many
 * programmes this balance reaches within the caps.
 */
export function BalanceDeck() {
  const { card, points, setPoints, when, setWhen, source } = useCardPage()
  const c = data.card(card)
  const dates = useMemo(() => changeDates(data, [card]), [card])
  const results = useMemo(
    () => data.routesForCard(card).map((r) => transfer(data, card, r.programme, points, when)).filter((r) => r.status === 'ok'),
    [card, points, when],
  )
  const unstated = useMemo(() => reachCount(data, card, when).unstated, [card, when])
  if (!c) return null
  const reached = results.filter((r) => r.miles > 0)
  // The tested headline rule: an alliance airline leads, then any airline; confirmed before reported at the same figure.
  const head = headlineRank(data, results.filter((r) => r.route?.kind === 'airline'))
  const top = head?.result
  const topName = top ? data.programme(top.programme)?.name ?? top.programme : null
  const live = top ? `${formatNumber(points)} ${c.pointsName}: ${formatNumber(top.miles)} ${unitWord('airline', top.miles)} in ${topName}; ${formatNumber(reached.length + unstated)} programmes reached${unstated ? `, ${formatNumber(unstated)} with rates not yet stated` : ''}.` : ''

  return (
    <div className="pmc-deck">
      <div className="pmc-deck__input">
        <PointsInput value={points} onChange={setPoints} unit={c.pointsName} label={`${c.pointsName} on this card`} hint={balanceHint(source)} size="hero" />
        {dates.length ? (
          <div className="pmc-deck__when">
            <p className="pm-label">Rates</p>
            <WhenSwitch dates={dates} value={when} onChange={setWhen} label="Rates for" className="mt-2" />
          </div>
        ) : null}
      </div>
      <dl className="pmc-deck__figures">
        <div>
          <dt className="pm-label">{head ? HEADLINE_LABEL[head.role] : 'Most to one airline'}</dt>
          <dd>
            {top ? (
              <>
                <span className="pmc-deck__big"><NumberRoll value={top.miles} minChars={8} srSuffix="miles" /></span>
                <span className="pmc-deck__cap">miles in {topName} <StatusMark tier={top.tier} compact /></span>
              </>
            ) : <span className="pmc-deck__cap">No airline figure {when === 'today' ? 'for this card' : 'after this date'}</span>}
          </dd>
        </div>
        <div>
          <dt className="pm-label">Programmes this balance reaches</dt>
          <dd>
            <span className="pmc-deck__big"><NumberRoll value={reached.length + unstated} minChars={2} srSuffix="programmes" /></span>
            <span className="pmc-deck__cap">{unstated ? `${formatNumber(unstated)} with rates not yet stated from ${formatDate(when)}` : 'within every cap and minimum'}</span>
          </dd>
        </div>
      </dl>
      <LiveRegion text={live} />
    </div>
  )
}
