'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { transfer, type ClientCard, type DataIndex, type When } from '@/lib/guide/calc'
import { describeRatio, formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { minimumPills } from '@/lib/guide/calc/labels'
import { WalletButton } from '@/components/ui/WalletButton'
import { BoardingPass } from '@/components/ui/BoardingPass'
import { CardObject } from '@/components/ui/CardObject'
import { FlightPath } from '@/components/ui/FlightPath'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { StatusMark, UnconfirmedNote } from '@/components/ui/StatusMark'
import { Emblem } from './Emblem'
import { limitWords, type BoardRow } from './instrument-model'
import { ArrivalText } from '@/components/ui/terms'

export interface PassPanelProps {
  index: DataIndex
  card: ClientCard
  row: BoardRow
  points: number
  when: When
  /** The card's announced change date, if any: the pass shows the other side of it. */
  changeDate: string | null
  /** Increment to fly the marker. */
  run: number
  /** True when `points` is the reader's own balance (saved with the card when they add it), not the example. */
  ownPoints: boolean
  /** Distinguishes the two instances (aside, sheet) for ids. */
  idPrefix: string
}

/**
 * The focused result as a boarding pass: from the card to the programme,
 * points used, what arrives, what limited it, how long it takes and the
 * minimum (words first, exact terms beside them), with the flight path
 * between the card and the emblem. Every figure is from transfer().
 */
export function PassPanel({ index, card, row, points, when, changeDate, run, ownPoints, idPrefix }: PassPanelProps) {
  const { programme: prog, result } = row
  const route = result.route
  const unit = unitWord(prog.kind)
  const limited = row.numbered ? limitWords(index, result, card.pointsName) : null
  const mins = route ? minimumPills(route.min) : []
  // The other side of the announced change, so the reader sees what moves.
  const other = changeDate ? transfer(index, card.slug, prog.slug, points, when === 'today' ? changeDate : 'today') : null
  const otherLabel = changeDate ? (when === 'today' ? `From ${formatDate(changeDate)}` : 'Today') : ''
  const headingId = `${idPrefix}-pass-title`
  // A new destination arrives like a pass slid across the counter: up a little and settling, on the object spring.
  const arrive = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const el = arrive.current
    if (!el || typeof el.animate !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.animate(
      [{ opacity: 0.35, transform: 'translate3d(0, 14px, 0) rotate(-0.6deg)' }, { opacity: 1, transform: 'none' }],
      { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' },
    )
  }, [prog.slug, card.slug])

  return (
    <div ref={arrive} className="pm-hpass" aria-labelledby={headingId} role="group">
      <BoardingPass
        tone="paper"
        muted={!row.numbered}
        barcode={`${card.slug}>${prog.slug}`}
        header={
          <div className="pm-hpass__band">
            <span className="pm-label">Boarding pass</span>
            <span className="pm-label pm-hpass__when">{when === 'today' ? 'Rates today' : `Rates from ${formatDate(when)}`}</span>
            <StatusMark tier={result.tier} />
          </div>
        }
        stub={row.numbered ? (
          <div className="pm-hpass__stub">
            <p className="pm-label">{unit} that arrive</p>
            <p className="pm-hpass__miles pm-num">
              <NumberRoll value={result.miles} minChars={8} srSuffix={`${unitWord(prog.kind, result.miles)} in ${prog.name}`} />
            </p>
            <p className="pm-hpass__unit">{prog.shortName} {unitWord(prog.kind, result.miles)}</p>
          </div>
        ) : undefined}
      >
        <FlightPath
          tone="paper"
          run={run}
          bend={0.26}
          className="pm-hpass__flight"
          from={<CardObject card={card} size="sm" tilt={false} shadow={false} />}
          to={<Emblem slug={prog.slug} size={52} eager />}
          label={row.numbered && result.ratio ? <span className="pm-hpass__ratio pm-tabular">{ratioText(result.ratio)}</span> : undefined}
        />
        <h3 id={headingId} className="pm-hpass__title">
          <span className="pm-hpass__from">{card.shortName}</span>
          <span aria-hidden className="pm-hpass__arrow"> → </span>
          <span className="pm-sr"> to </span>
          {prog.shortName}
        </h3>

        {row.numbered && result.ratio ? (
          <>
            <dl className="pm-hpass__fields">
              <div>
                <dt className="pm-label">Points used</dt>
                <dd><strong className="pm-tabular">{formatNumber(result.pointsUsed)}</strong> <span className="pm-hpass__of">of {formatNumber(result.asked)} {card.pointsName}</span></dd>
              </div>
              <div>
                <dt className="pm-label">Rate</dt>
                <dd>{describeRatio(result.ratio, card.pointsName, prog.kind)}</dd>
              </div>
              <div>
                <dt className="pm-label">Transfer time</dt>
                <dd><ArrivalText time={route?.time} /></dd>
              </div>
              <div>
                <dt className="pm-label">Minimum</dt>
                <dd>
                  {mins.length ? mins.map((m) => m.text).join(', ') : 'Not stated'}
                  {route?.min?.points ? <span className="pm-hpass__exact">{formatNumber(route.min.points)} {card.pointsName}{route.min.programmeUnits ? `, and ${formatNumber(route.min.programmeUnits)} ${unit} at the programme` : ''}</span> : null}
                </dd>
              </div>
            </dl>
            <div className="pm-hpass__limit" data-limited={limited ? 'true' : 'false'}>
              <p className="pm-label">What limited it</p>
              <p>{limited ?? 'Nothing: every point moves.'}</p>
            </div>
            {other ? (
              <p className="pm-hpass__other">
                <span className="pm-label">{otherLabel}</span>{' '}
                {other.status === 'ok' && other.ratio
                  ? <><strong className="pm-tabular">{formatNumber(other.miles)}</strong> {unitWord(prog.kind, other.miles)} at {ratioText(other.ratio)}</>
                  : other.status === 'unclear' ? 'The notice does not say what this route becomes.' : 'No number.'}
              </p>
            ) : null}
          </>
        ) : result.status === 'unclear' ? (
          <p className="pm-hpass__note">The announced change does not say clearly what this route becomes, so we show no number from {formatDate(when)}.</p>
        ) : (
          <UnconfirmedNote className="mt-4" />
        )}
      </BoardingPass>

      <div className="pm-hpass__actions">
        <WalletButton card={card.slug} name={card.name} balance={ownPoints ? points : null} />
        <div className="pm-hpass__links">
          <Link href={`/cards/${card.slug}`} className="pm-hlink">{card.shortName} <span aria-hidden>→</span></Link>
          <Link href={`/programs/${prog.slug}`} className="pm-hlink">{prog.shortName} <span aria-hidden>→</span></Link>
        </div>
      </div>
    </div>
  )
}
