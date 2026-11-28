'use client'

import { useState } from 'react'
import { ArrowUpRight, ChevronDown, Plane, Radar } from 'lucide-react'
import { seenAgo, type LiveSeatState } from '@/lib/live-seats'
import { EXAMPLE_LABEL } from '../_kit/examples'
import type { TransferOption } from '../_kit/types'
import { bestBonus, daysLeft, ratioText, seatText, transferTimeText, viaText } from './flap'
import { SplitFlap } from './SplitFlap'

type Fmt = (n: number) => string
type ShortName = (programId: string, fallback: string) => string

const ROW_STAGGER_TICKS = 2.2

function TripBand({ title, trip, right }: { title: string; trip?: string; right?: string }) {
  return (
    <div className="b-band">
      <span className="b-band-title">
        <Plane size={18} strokeWidth={2.4} aria-hidden /> {title}
        {trip && <span className="b-band-trip">{trip}</span>}
      </span>
      {right && <span className="b-band-trip">{right}</span>}
    </div>
  )
}

/** Before any search: the board explains itself, no made-up departures. */
export function IdleBoard() {
  const lines = ['add your points', 'choose a route', 'see every airline']
  return (
    <div className="b-panel">
      <TripBand title="Departures" right="Standby" />
      <ol className="b-idle">
        {lines.map((line, i) => (
          <li key={line}>
            <span className="b-idle-n">0{i + 1}</span>
            <SplitFlap text={line} width={18} delayTicks={i * 4} size="md" tone={i === 0 ? 'yellow' : 'ink'} label={line} />
          </li>
        ))}
      </ol>
      <div className="b-foot">
        <span>Exact transfer ratios</span>
        <span>Verified bonuses only</span>
        <span>No estimates</span>
      </div>
    </div>
  )
}

export function LoadingBoard({ trip }: { trip: string }) {
  return (
    <div className="b-panel" aria-busy="true">
      <TripBand title="Departures" trip={trip} right="Updating" />
      <p className="b-note" role="status">Reading transfer partners for your points…</p>
      <ul className="b-rows">
        {[0, 1, 2, 3, 4].map((i) => (
          <li className="b-row" key={i}>
            <div className="b-row-head" style={{ cursor: 'default' }}>
              <i className="b-lamp" style={{ ['--lamp' as string]: 'var(--b-dim)' }} />
              <span className="b-airline"><SplitFlap text="" width={12} spin size="md" /></span>
              <span className="b-miles"><SplitFlap text="" width={9} spin size="md" tone="yellow" /></span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function MessageBoard({ title, flap, message, action }: { title: string; flap: string; message: string; action?: React.ReactNode }) {
  return (
    <div className="b-panel">
      <TripBand title={title} />
      <div className="b-empty" role="status">
        <SplitFlap text={flap} width={Math.max(flap.length, 12)} size="md" tone="bad" label={flap} />
        <p>{message}</p>
        {action && <div className="b-actions" style={{ justifyContent: 'center' }}>{action}</div>}
      </div>
    </div>
  )
}

type ResultsProps = {
  options: TransferOption[]
  trip: string
  region: 'us' | 'in'
  fmt: Fmt
  shortName: ShortName
  now: number
  seatFor: (programId: string) => LiveSeatState
  isExample: (programId: string) => boolean
  onCheckSeats: (programId: string) => void
}

export function ResultsBoard({ options, trip, region, fmt, shortName, now, seatFor, isExample, onCheckSeats }: ResultsProps) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="b-panel">
      <TripBand title="Departures" trip={trip} right={`${options.length} airline${options.length === 1 ? '' : 's'}`} />
      <p className="b-note">
        Transfer ratios and verified bonuses are exact. Seats aren&apos;t checked yet: each airline&apos;s own search shows what&apos;s open.
      </p>
      <div className="b-cols b-grid" aria-hidden>
        <span>Airline</span>
        <span>Via</span>
        <span className="b-right">Miles</span>
        <span className="b-right">Seats</span>
        <span />
      </div>
      <ul className="b-rows">
        {options.map((option, index) => (
          <BoardRow
            key={option.program_id}
            option={option}
            index={index}
            region={region}
            fmt={fmt}
            shortName={shortName}
            now={now}
            seat={seatFor(option.program_id)}
            example={isExample(option.program_id)}
            open={open === option.program_id}
            onToggle={() => setOpen((current) => (current === option.program_id ? null : option.program_id))}
            onCheckSeats={() => onCheckSeats(option.program_id)}
          />
        ))}
      </ul>
      <div className="b-foot">
        <span>{region === 'in' ? 'India' : 'United States'} catalog</span>
        <span>Tap a row for transfer steps</span>
      </div>
    </div>
  )
}

type RowProps = {
  option: TransferOption
  index: number
  region: 'us' | 'in'
  fmt: Fmt
  shortName: ShortName
  now: number
  seat: LiveSeatState
  example: boolean
  open: boolean
  onToggle: () => void
  onCheckSeats: () => void
}

function BoardRow({ option, index, fmt, shortName, now, seat, example, open, onToggle, onCheckSeats }: RowProps) {
  const name = shortName(option.program_id, option.program_name)
  const bonus = bestBonus(option)
  const status = seatText(seat, fmt)
  const delay = Math.round(index * ROW_STAGGER_TICKS)
  const detailId = `b-detail-${option.program_id}`
  // Example values are labelled where they appear: next to the bonus and next to the seat result.
  const seatExample = example && (seat.status === 'found' || seat.status === 'none_found' || seat.status === 'failed')
  const bonusExample = example && Boolean(bonus)

  const seatLabel =
    seat.status === 'found'
      ? `${fmt(seat.miles)} miles plus ${seat.taxes.currency} ${fmt(Math.round(seat.taxes.amount))} taxes, ${seat.seats} seat${seat.seats === 1 ? '' : 's'}`
      : status.text

  return (
    <li className="b-row" data-open={open}>
      <button type="button" className="b-row-head" aria-expanded={open} aria-controls={detailId} onClick={onToggle}>
        <i className="b-lamp" style={{ ['--lamp' as string]: option.color_hex ?? 'var(--b-yellow)' }} aria-hidden />
        <span className="b-airline">
          <SplitFlap text={name} width={12} delayTicks={delay} size="md" label={option.program_name} />
        </span>
        <span className="b-via">
          <span className="b-via-text">{viaText(option, shortName)}</span>
          {bonus && (
            <span className="b-bonus">
              +{bonus.pct}% bonus{bonus.ends && now > 0 ? ` · ${daysLeft(bonus.ends, now)} days` : ''}
            </span>
          )}
          {bonusExample && <span className="b-example">{EXAMPLE_LABEL}</span>}
        </span>
        <span className="b-miles">
          <SplitFlap text={fmt(option.miles_available)} width={9} align="right" delayTicks={delay + 3} size="md" tone="yellow" label={`${fmt(option.miles_available)} miles`} />
        </span>
        <span className="b-status">
          <SplitFlap text={status.text} width={12} align="right" delayTicks={delay + 5} size="sm" tone={status.tone === 'dim' ? 'dim' : status.tone === 'good' ? 'good' : status.tone === 'bad' ? 'bad' : 'busy'} label={`Seats: ${seatLabel}`} />
          {(seat.status === 'found' || seat.status === 'none_found') && (
            <span className="b-status-sub">
              {seat.status === 'found' && <span>{seat.seats} seat{seat.seats === 1 ? '' : 's'}</span>}
              <span>{now > 0 ? `seen ${seenAgo(seat.checked_at, now)}` : 'seen recently'}</span>
              <span>{seat.source === 'you' ? 'by you' : 'by a member'}</span>
              {seatExample && <span className="b-example">{EXAMPLE_LABEL}</span>}
            </span>
          )}
          {seat.status === 'failed' && seatExample && (
            <span className="b-status-sub"><span className="b-example">{EXAMPLE_LABEL}</span></span>
          )}
        </span>
        <ChevronDown className="b-chev" size={18} aria-hidden />
      </button>

      {open && (
        <div className="b-detail" id={detailId}>
          <ul className="b-paths">
            {option.miles_held > 0 && (
              <li className="b-path">
                <span className="b-path-from"><i style={{ ['--dot' as string]: option.color_hex ?? '#888' }} />Already in your {name} account</span>
                <span className="b-path-miles">{fmt(option.miles_held)}</span>
              </li>
            )}
            {option.paths.map((path) => {
              const time = transferTimeText(path)
              return (
                <li className="b-path" key={path.from_program_id}>
                  <span className="b-path-from"><i style={{ ['--dot' as string]: 'var(--b-yellow)' }} />{path.from_program_name}</span>
                  <span className="b-path-miles">+{fmt(path.miles)}</span>
                  <span className="b-path-meta">
                    <span>{fmt(path.points)} pts → {ratioText(path)}</span>
                    {time && <span>· {time === 'instant' ? 'arrives instantly' : `up to ${time}`}</span>}
                    {path.bonus_pct ? <span className="b-bonus">+{path.bonus_pct}% bonus</span> : null}
                  </span>
                </li>
              )
            })}
          </ul>
          <div className="b-actions">
            {option.airline_search && (
              <a className="b-btn b-btn-solid" href={option.airline_search.url} target="_blank" rel="noopener noreferrer">
                {option.airline_search.label} <ArrowUpRight size={18} aria-hidden />
              </a>
            )}
            <button type="button" className="b-btn b-btn-ghost" onClick={onCheckSeats} disabled={seat.status === 'checking'}>
              <Radar size={17} aria-hidden /> Check live seats
            </button>
            {seat.status === 'failed' && <p className="b-btn-note">{seat.reason}</p>}
          </div>
        </div>
      )}
    </li>
  )
}
