'use client'

import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import type { LiveSeatState } from '@/lib/live-seats'
import type { LabProgram, TransferOption } from '../_kit/types'
import { BoardingPass, Stamp } from './BoardingPass'
import { cabinLabel, ticketDate } from './format'
import { useNow } from './hooks'
import type { Answers } from './steps'

export type ResultStatus = 'loading' | 'done' | 'error'

type Props = {
  status: ResultStatus
  options: TransferOption[] | null
  answers: Answers
  region: 'us' | 'in'
  programsById: Map<string, LabProgram>
  seatFor: (programId: string, index: number) => LiveSeatState
  exampleFor: (index: number) => { seat: boolean; bonus: boolean }
  reduce: boolean
  onRetry: () => void
  onEditWallet: () => void
  /** Desktop: shown to the right of the summary. */
  aside?: React.ReactNode
}

function Head({ aside, children }: { aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="results-head">
      <div>{children}</div>
      {aside}
    </div>
  )
}

function routeLine(answers: Answers, region: 'us' | 'in') {
  return `${answers.origin} → ${answers.destination} · ${ticketDate(answers.date, region)} · ${cabinLabel(answers.cabin)} · ${answers.passengers} ${answers.passengers === 1 ? 'traveller' : 'travellers'}`
}

export function Results(props: Props) {
  const { status, options, answers, region, reduce } = props

  if (status === 'loading' || (status === 'done' && options === null)) {
    return <Printer reduce={reduce} line={routeLine(answers, region)} aside={props.aside} />
  }

  if (status === 'error') {
    return (
      <section className="results" aria-live="polite">
        <Head aside={props.aside}>
          <h2 className="summary">
            The printer <em>jammed.</em>
          </h2>
          <p className="route-line">{routeLine(answers, region)}</p>
        </Head>
        <div className="ticket-form" style={{ maxWidth: 420, marginTop: 28, position: 'relative' }}>
          <p className="stub-text" style={{ marginTop: 0, fontSize: 15 }}>
            We couldn&apos;t reach the search just now. Nothing about your points has changed.
          </p>
          <div style={{ position: 'absolute', right: 16, top: -18 }}>
            <Stamp tone="red" big="Not printed" rotate={8} reduce={reduce} />
          </div>
          <button type="button" className="cta" style={{ marginTop: 18 }} onClick={props.onRetry}>
            <RotateCcw className="h-4 w-4" aria-hidden /> Try again
          </button>
        </div>
      </section>
    )
  }

  const list = options ?? []
  if (list.length === 0) {
    return (
      <section className="results" aria-live="polite">
        <Head aside={props.aside}>
          <h2 className="summary">
            No boarding <em>today.</em>
          </h2>
          <p className="route-line">{routeLine(answers, region)}</p>
        </Head>
        <div className="ticket-form" style={{ maxWidth: 460, marginTop: 28, position: 'relative' }}>
          <p className="stub-strong">These points don&apos;t transfer to an airline.</p>
          <p className="stub-text" style={{ fontSize: 15 }}>
            Card points such as Chase, Amex, Capital One{region === 'in' ? ', HDFC or Axis' : ' or Citi'} move to airline programs. Add some to your
            wallet to see where they can go.
          </p>
          <div style={{ position: 'absolute', right: 14, top: -20 }}>
            <Stamp tone="red" big="No boarding" small="today" rotate={9} reduce={reduce} />
          </div>
          <button type="button" className="cta" style={{ marginTop: 18 }} onClick={props.onEditWallet}>
            Edit wallet
          </button>
        </div>
      </section>
    )
  }

  return <Deck {...props} options={list} />
}

function Deck({ options, answers, region, programsById, seatFor, exampleFor, reduce, aside }: Props & { options: TransferOption[] }) {
  const listRef = useRef<HTMLOListElement>(null)
  const [current, setCurrent] = useState(0)
  const now = useNow()
  const total = options.length

  function passes(): HTMLElement[] {
    return Array.from(listRef.current?.querySelectorAll<HTMLElement>('[data-pass]') ?? [])
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLOListElement>) {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    const delta = keys[event.key]
    if (!delta) return
    const all = passes()
    const index = all.findIndex((el) => el === document.activeElement)
    if (index === -1) return
    event.preventDefault()
    const next = all[Math.max(0, Math.min(all.length - 1, index + delta))]
    next.focus({ preventScroll: true })
    next.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', inline: 'center', block: 'nearest' })
  }

  function onScroll() {
    const list = listRef.current
    if (!list) return
    const middle = list.scrollLeft + list.clientWidth / 2
    let best = 0
    let bestDistance = Infinity
    passes().forEach((el, i) => {
      const li = el.closest('li')
      if (!li) return
      const distance = Math.abs(li.offsetLeft + li.offsetWidth / 2 - middle)
      if (distance < bestDistance) {
        bestDistance = distance
        best = i
      }
    })
    setCurrent(best)
  }

  return (
    <section className="results" aria-live="polite">
      <Head aside={aside}>
        <h2 className="summary">
          <em>{total}</em> {total === 1 ? 'airline' : 'airlines'} your points can reach
        </h2>
        <p className="route-line">{routeLine(answers, region)}</p>
        <p className="note">Seats aren&apos;t checked yet. Each pass links to that airline&apos;s own award search, which shows what&apos;s open.</p>
      </Head>

      <ol ref={listRef} className="deck" aria-label="Boarding passes" onKeyDown={onKeyDown} onScroll={onScroll}>
        {options.map((option, index) => {
          const example = exampleFor(index)
          return (
            <li key={option.program_id}>
              <motion.div
                initial={reduce ? false : { opacity: 0, y: -34, rotateX: -38, transformPerspective: 900 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 20, delay: Math.min(index, 8) * 0.09 }}
                style={{ transformOrigin: 'top center' }}
              >
                <BoardingPass
                  option={option}
                  answers={answers}
                  region={region}
                  programsById={programsById}
                  seat={seatFor(option.program_id, index)}
                  exampleSeat={example.seat}
                  exampleBonus={example.bonus}
                  now={now}
                  reduce={reduce}
                  index={index}
                />
              </motion.div>
            </li>
          )
        })}
      </ol>
      {total > 1 && (
        <p className="deck-count" aria-hidden>
          Pass {current + 1} / {total} · swipe
        </p>
      )}
    </section>
  )
}

function Printer({ reduce, line, aside }: { reduce: boolean; line: string; aside?: React.ReactNode }) {
  return (
    <section className="results" aria-live="polite" aria-busy="true">
      <Head aside={aside}>
        <h2 className="summary">
          Printing your <em>passes…</em>
        </h2>
        <p className="route-line">{line}</p>
      </Head>
      <div className="printer" aria-hidden>
        <div className="printer-slot" />
        <div className="printer-out">
          <motion.div
            className="printer-paper"
            initial={reduce ? false : { y: '-100%' }}
            animate={reduce ? undefined : { y: ['-100%', '0%', '0%'] }}
            transition={reduce ? undefined : { duration: 2.4, times: [0, 0.75, 1], repeat: Infinity, ease: [0.3, 0.7, 0.3, 1] }}
          >
            <div className="pass-kicker" style={{ marginTop: 0 }}>
              <span>Boarding pass · Award</span>
              <span>Class —</span>
            </div>
            <div className="skeleton" style={{ width: '62%', height: 22, marginTop: 14 }} />
            <div className="skeleton" style={{ width: '88%', height: 30, marginTop: 18 }} />
            <div className="skeleton" style={{ width: '70%' }} />
            <div className="skeleton" style={{ width: '40%', height: 26, marginTop: 20 }} />
            <div className="skeleton" />
            <div className="skeleton" style={{ width: '84%' }} />
          </motion.div>
        </div>
      </div>
      <p className="printer-label">Matching your points to airline programs</p>
    </section>
  )
}
