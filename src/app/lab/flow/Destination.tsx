'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, ChevronDown, Plane, Radar, SearchX, TriangleAlert, Check } from 'lucide-react'
import { useState } from 'react'
import { seenAgo, type LiveSeatState } from '@/lib/live-seats'
import { EXAMPLE_LABEL } from '../_kit/examples'
import type { TransferOption } from '../_kit/types'
import { CountUp } from './CountUp'
import { CABINS, formatMoney, formatNumber, programColor, ratioLabel, shortDate, transferTimeLabel, type Region } from './format'
import { useNow } from './hooks'

export function SeatSlot({ state, airline, region }: { state: LiveSeatState; airline: string; region: Region }) {
  const now = useNow()
  const [asked, setAsked] = useState(false)

  if (state.status === 'not_checked') {
    return (
      <div className="f-seat" data-status="not_checked">
        <span className="f-seat-icon" aria-hidden><Radar size={16} /></span>
        <span className="f-seat-text">
          <strong>{asked ? 'Live seats need the PointsMax extension' : 'Seats not checked yet'}</strong>
          <small>{asked ? 'It reads the airline’s own search in your browser. Coming soon.' : `See what ${airline} has open for your date.`}</small>
        </span>
        {!asked && (
          <button type="button" className="f-seat-btn" onClick={() => setAsked(true)}>
            Check live seats
          </button>
        )}
      </div>
    )
  }

  if (state.status === 'checking') {
    return (
      <div className="f-seat" data-status="checking" role="status">
        <span className="f-seat-icon f-radar" aria-hidden><Radar size={16} /></span>
        <span className="f-seat-text">
          <strong>Checking {airline}…</strong>
          <small>Reading the airline’s award search in your browser</small>
        </span>
      </div>
    )
  }

  if (state.status === 'found') {
    const cabin = CABINS.find((c) => c.value === state.cabin)?.label ?? state.cabin
    return (
      <div className="f-seat" data-status="found">
        <span className="f-seat-icon" aria-hidden><Check size={17} strokeWidth={2.6} /></span>
        <span className="f-seat-text">
          <span className="f-seat-found">
            {formatNumber(state.miles, region)} mi + {formatMoney(state.taxes.amount, state.taxes.currency, region)}
          </span>
          <small>
            {state.seats} seat{state.seats === 1 ? '' : 's'} · {cabin} · {shortDate(state.date, region)} · seen {seenAgo(state.checked_at, now)}
            {state.source === 'shared' ? ' in shared results' : ' by you'}
          </small>
        </span>
      </div>
    )
  }

  if (state.status === 'none_found') {
    return (
      <div className="f-seat" data-status="none_found">
        <span className="f-seat-icon" aria-hidden><SearchX size={16} /></span>
        <span className="f-seat-text">
          <strong>No award seats on this date</strong>
          <small>Checked {seenAgo(state.checked_at, now)}{state.source === 'shared' ? ' in shared results' : ' by you'}. Try nearby dates on {airline}.</small>
        </span>
      </div>
    )
  }

  return (
    <div className="f-seat" data-status="failed">
      <span className="f-seat-icon" aria-hidden><TriangleAlert size={16} /></span>
      <span className="f-seat-text">
        <strong>Couldn’t read {airline}</strong>
        <small>{state.reason}</small>
      </span>
    </div>
  )
}

export function DestinationCard({
  option,
  region,
  expanded,
  highlight,
  seat,
  example,
  index,
  sourceColors,
  onToggle,
}: {
  option: TransferOption
  sourceColors: Map<string, string>
  region: Region
  expanded: boolean
  highlight: boolean
  seat: LiveSeatState
  example: boolean
  index: number
  onToggle: () => void
}) {
  const reduce = useReducedMotion()
  const color = programColor(option.color_hex)
  const bestBonus = option.paths.reduce<{ pct: number; ends: string | null } | null>(
    (best, p) => (p.bonus_pct && (!best || p.bonus_pct > best.pct) ? { pct: p.bonus_pct, ends: p.bonus_ends } : best),
    null,
  )
  const instant = option.paths.some((p) => p.is_instant)
  const bodyId = `dest-${option.program_id}`

  return (
    <motion.article
      id={`card-${option.program_id}`}
      className="f-panel f-dest"
      data-highlight={highlight}
      data-expanded={expanded}
      style={{ ['--dest' as string]: color }}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 26, delay: reduce ? 0 : Math.min(index, 10) * 0.04 }}
      layout={reduce ? false : 'position'}
    >
      <button type="button" className="f-dest-head" aria-expanded={expanded} aria-controls={bodyId} onClick={onToggle}>
        <span className="f-tail" aria-hidden><Plane size={18} /></span>
        <span style={{ minWidth: 0 }}>
          <span className="f-dest-name">{option.program_name}</span>
          <span className="f-dest-meta">
            {bestBonus && (
              <span className="f-pill f-pill-bonus">
                +{bestBonus.pct}% bonus{bestBonus.ends ? ` · until ${shortDate(bestBonus.ends, region)}` : ''}
              </span>
            )}
            {instant && <span className="f-pill">Instant</span>}
            {option.paths.length > 1 && <span className="f-pill">{option.paths.length} ways in</span>}
            {option.miles_held > 0 && <span className="f-pill">In your account</span>}
            {example && <span className="f-pill f-pill-example">{EXAMPLE_LABEL}</span>}
          </span>
        </span>
        <span className="f-miles">
          <strong>
            <CountUp value={option.miles_available} format={(n) => formatNumber(n, region)} delay={reduce ? 0 : 0.2 + Math.min(index, 8) * 0.05} />
          </strong>
          <span>
            miles <ChevronDown className="f-chev" size={13} style={{ verticalAlign: '-2px' }} aria-hidden />
          </span>
        </span>
      </button>

      <SeatSlot state={seat} airline={option.program_name} region={region} />

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            id={bodyId}
            key="body"
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
            style={{ overflow: 'hidden' }}
          >
            <div className="f-dest-body">
              <ul className="f-paths">
                {option.miles_held > 0 && (
                  <li className="f-path">
                    <span className="f-path-from">
                      <span className="f-dot" style={{ background: color }} aria-hidden />
                      <span>Already in your account</span>
                    </span>
                    <span className="f-path-facts">No transfer needed</span>
                    <span className="f-path-miles">{formatNumber(option.miles_held, region)}</span>
                  </li>
                )}
                {option.paths.map((path) => (
                  <li key={path.from_program_id} className="f-path">
                    <span className="f-path-from">
                      <span className="f-dot" style={{ background: sourceColors.get(path.from_program_id) ?? 'var(--f-accent-2)' }} aria-hidden />
                      <span>{path.from_program_name}</span>
                    </span>
                    <span className="f-path-facts">
                      <span>
                        <b>{formatNumber(path.points, region)}</b> pts at <b>{ratioLabel(path)}</b>
                      </span>
                      <span>· {transferTimeLabel(path)}</span>
                      {path.bonus_pct ? <span className="f-pill f-pill-bonus">+{path.bonus_pct}%</span> : null}
                    </span>
                    <span className="f-path-miles">+{formatNumber(path.miles, region)}</span>
                  </li>
                ))}
              </ul>
              {option.airline_search && (
                <div className="f-dest-foot">
                  {option.airline_search.note ? <p className="f-airline-note">{option.airline_search.note}</p> : <span />}
                  <a className="f-airline-link" href={option.airline_search.url} target="_blank" rel="noopener noreferrer">
                    {option.airline_search.label} <ArrowUpRight size={16} aria-hidden />
                  </a>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}
