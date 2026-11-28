'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Pencil, Plane } from 'lucide-react'
import type { LabProgram } from '../_kit/types'
import { findAirport } from './AirportField'
import { cabinLabel, CABINS, formatNumber, ticketDate } from './format'
import { validWallet, type Answers, type Step } from './steps'

function Ink({ value, reduce, placeholder = '———' }: { value: string | null; reduce: boolean; placeholder?: string }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={value ?? 'blank'}
        className={value ? 'ink-in' : 'ink-blank'}
        initial={reduce ? false : { opacity: 0, scale: 1.35, filter: 'blur(3px)' }}
        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
        exit={{ opacity: 0 }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 22 }}
      >
        {value ?? placeholder}
      </motion.span>
    </AnimatePresence>
  )
}

/** Desktop only: the pass fills in as each question is answered. Mirrors the form, so hidden from screen readers. */
export function LivePass({
  answers,
  step,
  region,
  programsById,
  reduce,
}: {
  answers: Answers
  step: Step
  region: 'us' | 'in'
  programsById: Map<string, LabProgram>
  reduce: boolean
}) {
  const from = findAirport(answers.origin)
  const to = findAirport(answers.destination)
  const wallet = validWallet(answers.wallet)
  const cabinCode = CABINS.find((c) => c.value === answers.cabin)?.code ?? '—'

  return (
    <motion.div
      className="live-pass"
      aria-hidden
      animate={reduce ? undefined : { y: [0, -6, 0], rotate: [2.2, 1.6, 2.2] }}
      transition={reduce ? undefined : { duration: 7, repeat: Infinity, ease: 'easeInOut' }}
    >
      <div className="pass">
        <div className="pass-main">
          <div className="pass-band" style={{ background: 'var(--red)' }} />
          <div className="pass-kicker">
            <span>Your pass · printing</span>
            <span>Class {cabinCode}</span>
          </div>
          <p className="live-title">Where your points go</p>

          <div className="pass-route">
            <span className={`iata ${step === 'from' ? 'live-current' : ''}`}>
              <Ink value={answers.origin || null} reduce={reduce} />
              <span className="city">{from?.city ?? 'From'}</span>
            </span>
            <span className="flightpath">
              <Plane className="h-4 w-4" />
            </span>
            <span className={`iata to ${step === 'to' ? 'live-current' : ''}`}>
              <Ink value={answers.destination || null} reduce={reduce} />
              <span className="city">{to?.city ?? 'To'}</span>
            </span>
          </div>

          <dl className={`pass-meta ${step === 'when' ? 'live-current' : ''}`}>
            <div>
              <dt>Date</dt>
              <dd>
                <Ink value={answers.date ? ticketDate(answers.date, region) : null} reduce={reduce} />
              </dd>
            </div>
            <div>
              <dt>Cabin</dt>
              <dd>
                <Ink value={cabinLabel(answers.cabin).replace('Premium economy', 'Prem. econ')} reduce={reduce} />
              </dd>
            </div>
            <div>
              <dt>Pax</dt>
              <dd>
                <Ink value={String(answers.passengers)} reduce={reduce} />
              </dd>
            </div>
          </dl>

          <div className={`pass-miles ${step === 'wallet' ? 'live-current' : ''}`}>
            <span className="miles-label">Wallet</span>
            {wallet.length === 0 ? (
              <p className="live-empty">Card points and miles appear here</p>
            ) : (
              <ol className="legs">
                {wallet.map((w) => (
                  <li key={w.program_id} className="leg">
                    <span className="leg-path">
                      <span className="swatch" style={{ background: programsById.get(w.program_id)?.color_hex ?? 'var(--ink-soft)' }} />
                      <b>{programsById.get(w.program_id)?.short_name ?? 'Program'}</b>
                    </span>
                    <span className="leg-miles">{formatNumber(w.amount, region)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
        <div className="pass-stub">
          <div className="stub-row">
            <div>
              <div className="stub-label">Gate</div>
              <p className="stub-strong">Every airline your points reach</p>
            </div>
            <span className="barcode" />
          </div>
        </div>
      </div>
    </motion.div>
  )
}

/** Desktop results: the wallet that produced these passes, as luggage tags. */
export function WalletAside({
  answers,
  region,
  programsById,
  onEdit,
}: {
  answers: Answers
  region: 'us' | 'in'
  programsById: Map<string, LabProgram>
  onEdit: () => void
}) {
  const wallet = validWallet(answers.wallet)
  const tilts = ['-2deg', '1.4deg', '-0.8deg', '2deg']
  return (
    <div className="wallet-aside">
      <div className="wallet-aside-head">
        <span className="field-label" style={{ marginBottom: 0 }}>
          Your wallet
        </span>
        <button type="button" className="ghost" onClick={onEdit}>
          <Pencil className="h-3 w-3" aria-hidden /> Edit
        </button>
      </div>
      <ul className="tags hanging" aria-label="Your wallet">
        {wallet.map((w, i) => {
          const program = programsById.get(w.program_id)
          return (
            <li key={w.program_id} className="tag" style={{ '--tilt': tilts[i % tilts.length] } as React.CSSProperties}>
              <span className="tag-string" aria-hidden />
              <div className="tag-body">
                <span className="tag-hole" aria-hidden />
                <span className="tag-stripe" aria-hidden style={{ background: program?.color_hex ?? 'var(--ink-soft)' }} />
                <p className="tag-name">{program?.short_name ?? 'Program'}</p>
                <p className="tag-kind">{program?.kind === 'airline' ? 'Airline miles' : 'Card points'}</p>
                <p className="tag-amount" style={{ borderBottom: 0 }}>
                  {formatNumber(w.amount, region)}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
