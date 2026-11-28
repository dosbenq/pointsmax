'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, Plane, Radar } from 'lucide-react'
import { seenAgo, type LiveSeatState } from '@/lib/live-seats'
import { EXAMPLE_LABEL } from '../_kit/examples'
import type { LabProgram, TransferOption } from '../_kit/types'
import { findAirport } from './AirportField'
import { cabinLabel, CABINS, currencyAmount, formatNumber, ratioLabel, ticketDate, transferTimeLabel } from './format'
import { useCountUp } from './hooks'
import type { Answers } from './steps'

type StampTone = 'red' | 'green' | 'blue' | 'ink'

export function Stamp({
  tone,
  big,
  small,
  rotate = -6,
  reduce,
  delay = 0,
  className = '',
}: {
  tone: StampTone
  big: string
  small?: string
  rotate?: number
  reduce: boolean
  delay?: number
  className?: string
}) {
  return (
    <motion.span
      className={`stamp ${tone} ${className}`}
      initial={reduce ? false : { scale: 1.9, opacity: 0, rotate: rotate - 14 }}
      animate={{ scale: 1, opacity: 0.94, rotate }}
      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 17, delay }}
    >
      <span className="stamp-big">{big}</span>
      {small && <span className="stamp-small">{small}</span>}
    </motion.span>
  )
}

function ExampleTag() {
  return <span className="example">✱ {EXAMPLE_LABEL}</span>
}

function SeatStub({
  seat,
  example,
  airline,
  region,
  now,
  reduce,
}: {
  seat: LiveSeatState
  example: boolean
  airline: string
  region: 'us' | 'in'
  now: number | null
  reduce: boolean
}) {
  const [info, setInfo] = useState(false)
  const ago = (iso: string) => (now ? seenAgo(iso, now) : '')

  return (
    <div className="pass-stub" aria-live="polite">
      <div className="stub-label">Live seats</div>

      {seat.status === 'not_checked' && (
        <>
          <div className="stub-row" style={{ marginTop: 6 }}>
            <p className="stub-text" style={{ marginTop: 0 }}>
              Not checked yet
            </p>
            <button type="button" className="stub-button" aria-expanded={info} onClick={() => setInfo((v) => !v)}>
              <Radar className="h-3.5 w-3.5" aria-hidden /> Check live seats
            </button>
          </div>
          {info && (
            <p className="stub-info">
              Live seats arrive with the PointsMax browser extension, coming soon. Until then, {airline}&apos;s own search shows what&apos;s open.
            </p>
          )}
        </>
      )}

      {seat.status === 'checking' && (
        <div className="stub-row" style={{ marginTop: 8 }}>
          <div>
            <p className="stub-strong">Checking…</p>
            <p className="stub-text">Reading {airline}&apos;s own award search in your browser.</p>
          </div>
          <motion.span
            className="stamp ink"
            aria-hidden
            animate={reduce ? undefined : { y: [-10, 0, 0, -10], scale: [1.12, 0.96, 1, 1.12], opacity: [0.35, 0.9, 0.9, 0.35] }}
            transition={reduce ? undefined : { duration: 1.3, repeat: Infinity, ease: 'easeInOut', times: [0, 0.35, 0.65, 1] }}
            style={{ rotate: -8 }}
          >
            <span className="stamp-big">Checking</span>
          </motion.span>
        </div>
      )}

      {seat.status === 'found' && (
        <>
          <div className="stub-row" style={{ marginTop: 8, alignItems: 'flex-start' }}>
            <div>
              <p className="stub-strong">
                {formatNumber(seat.miles, region)} mi + {currencyAmount(seat.taxes.amount, seat.taxes.currency, region)}
              </p>
              <p className="stub-text">
                {seat.seats} {seat.seats === 1 ? 'seat' : 'seats'} · {cabinLabel(seat.cabin)} · {ticketDate(seat.date, region)}
              </p>
              <p className="stub-text">
                Seen {ago(seat.checked_at)} · {seat.source === 'you' ? 'your check' : 'shared result'}
              </p>
            </div>
            <Stamp tone="green" big="Seats" small="open" rotate={-10} reduce={reduce} />
          </div>
          {example && <ExampleTag />}
        </>
      )}

      {seat.status === 'none_found' && (
        <>
          <div className="stub-row" style={{ marginTop: 8 }}>
            <div>
              <p className="stub-strong">No award seats</p>
              <p className="stub-text">
                Seen {ago(seat.checked_at)} · {seat.source === 'you' ? 'your check' : 'shared result'}
              </p>
            </div>
            <Stamp tone="blue" big="Sold" small="out" rotate={7} reduce={reduce} />
          </div>
          {example && <ExampleTag />}
        </>
      )}

      {seat.status === 'failed' && (
        <>
          <div className="stub-row" style={{ marginTop: 8 }}>
            <div>
              <p className="stub-strong">Couldn&apos;t read {airline}</p>
              <p className="stub-text">{seat.reason}</p>
            </div>
            <span className="barcode" aria-hidden />
          </div>
          {example && <ExampleTag />}
        </>
      )}
    </div>
  )
}

type PassProps = {
  option: TransferOption
  answers: Answers
  region: 'us' | 'in'
  programsById: Map<string, LabProgram>
  seat: LiveSeatState
  exampleSeat: boolean
  exampleBonus: boolean
  now: number | null
  reduce: boolean
  index: number
}

export function BoardingPass({ option, answers, region, programsById, seat, exampleSeat, exampleBonus, now, reduce, index }: PassProps) {
  const miles = useCountUp(option.miles_available, reduce, 250 + Math.min(index, 8) * 80)
  const from = findAirport(answers.origin)
  const to = findAirport(answers.destination)
  const cabinCode = CABINS.find((c) => c.value === answers.cabin)?.code ?? ''
  const best = option.paths.reduce<(typeof option.paths)[number] | null>((top, p) => (p.bonus_pct && (!top || p.bonus_pct > (top.bonus_pct ?? 0)) ? p : top), null)
  const titleId = `pass-${option.program_id}`

  return (
    <article className="pass" tabIndex={0} aria-labelledby={titleId} data-pass>
      <div className="pass-main">
        <div className="pass-band" style={{ background: option.color_hex ?? 'var(--ink-soft)' }} aria-hidden />
        <div className="pass-kicker">
          <span>Boarding pass · Award</span>
          <span>Class {cabinCode}</span>
        </div>
        <h3 className="pass-airline" id={titleId}>
          {option.program_name}
        </h3>

        <div className="pass-route" aria-label={`${answers.origin} to ${answers.destination}`}>
          <span className="iata">
            {answers.origin}
            <span className="city">{from?.city ?? ''}</span>
          </span>
          <span className="flightpath" aria-hidden>
            <Plane className="h-4 w-4" />
          </span>
          <span className="iata to">
            {answers.destination}
            <span className="city">{to?.city ?? ''}</span>
          </span>
        </div>

        <dl className="pass-meta">
          <div>
            <dt>Date</dt>
            <dd>{ticketDate(answers.date, region)}</dd>
          </div>
          <div>
            <dt>Cabin</dt>
            <dd>{cabinLabel(answers.cabin).replace('Premium economy', 'Prem. econ')}</dd>
          </div>
          <div>
            <dt>Pax</dt>
            <dd>{answers.passengers}</dd>
          </div>
        </dl>

        <div className="pass-miles">
          <span className="miles-label">Miles you can have</span>
          <span className="miles-value" aria-label={`${formatNumber(option.miles_available, region)} miles`}>
            {formatNumber(miles, region)}
            <small>MI</small>
          </span>
          {best?.bonus_pct ? (
            <div className="bonus-stamp">
              <Stamp
                tone="red"
                big={`+${best.bonus_pct}% bonus`}
                small={best.bonus_ends ? `until ${ticketDate(best.bonus_ends, region)}` : undefined}
                rotate={-9}
                reduce={reduce}
                delay={0.5 + Math.min(index, 8) * 0.08}
              />
            </div>
          ) : null}
          {best?.bonus_pct && exampleBonus ? (
            <div>
              <ExampleTag />
            </div>
          ) : null}
        </div>

        <ol className="legs" aria-label="How the miles get there">
          {option.miles_held > 0 && (
            <li className="leg">
              <span className="leg-path">
                <b>Already yours</b>
              </span>
              <span className="leg-miles">{formatNumber(option.miles_held, region)}</span>
            </li>
          )}
          {option.paths.map((path) => {
            const source = programsById.get(path.from_program_id)
            return (
              <li key={path.from_program_id} className="leg">
                <span className="leg-path">
                  <b>{source?.short_name ?? path.from_program_name}</b>
                  <span className="arrow">→</span>
                  <span>{ratioLabel(path)}</span>
                  <span className="arrow">·</span>
                  <span>{transferTimeLabel(path)}</span>
                  {path.bonus_pct ? <span className="bonus">+{path.bonus_pct}%</span> : null}
                </span>
                <span className="leg-miles">+{formatNumber(path.miles, region)}</span>
              </li>
            )
          })}
        </ol>

        {option.airline_search && (
          <a className="airline-link" href={option.airline_search.url} target="_blank" rel="noopener noreferrer">
            <span>{option.airline_search.label.replace(/\s*↗\s*$/, '')}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
        )}
      </div>

      <SeatStub seat={seat} example={exampleSeat} airline={option.program_name} region={region} now={now} reduce={reduce} />
    </article>
  )
}
