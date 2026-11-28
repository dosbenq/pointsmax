'use client'

import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import './pass.css'

import { useMemo, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, LayoutList, MessageSquareText, Plane, RefreshCw } from 'lucide-react'
import type { LiveSeatState } from '@/lib/live-seats'
import { fetchTransferOptions, useLabState } from '../_kit/use-lab-state'
import type { Scenario } from '../_kit/scenarios'
import type { LabProgram, TransferOption } from '../_kit/types'
import { AirportField } from './AirportField'
import { LivePass, WalletAside } from './Aside'
import { CABINS, localeFor, ticketDate } from './format'
import { usePaperNoise } from './hooks'
import { Results, type ResultStatus } from './Results'
import { firstUnanswered, isAnswered, nextStep, previousStep, QUESTIONS, STEPS, validWallet, type Answers, type Step } from './steps'
import { WalletEditor } from './WalletEditor'
import { WhenFields as WhenFieldsInner } from './WhenFields'

const DAY = 86_400_000
// Module scope keeps render pure: a sensible default date ~2 months out.
const TODAY = new Date().toISOString().slice(0, 10)
const DEFAULT_DATE = new Date(Date.now() + 60 * DAY).toISOString().slice(0, 10)

const QUESTION_PARTS: Record<Step, [string, string, string]> = {
  from: ['Where are you flying ', 'from', '?'],
  to: ['And where ', 'to', '?'],
  when: ['When, and in which ', 'cabin', '?'],
  wallet: ["What's in your ", 'wallet', '?'],
}

const HINTS: Record<Step, string> = {
  from: 'Type a city or an airport code.',
  to: 'Where the miles should take you.',
  when: 'Pick a date and a cabin. You can change any answer later.',
  wallet: 'Add the card points and airline miles you hold. Each one is matched to every airline it transfers to.',
}

const EXAMPLE_SEATS = ['found_you', 'found_shared', 'none_found', 'failed']

const emptyAnswers = (): Answers => ({ origin: '', destination: '', date: DEFAULT_DATE, cabin: 'business', passengers: 1, wallet: [] })

function scenarioAnswers(scenario: Scenario): Answers {
  return {
    origin: scenario.trip.origin,
    destination: scenario.trip.destination,
    date: scenario.trip.date,
    cabin: scenario.trip.cabin,
    passengers: scenario.trip.passengers,
    wallet: scenario.wallet.map((w) => ({ program_id: w.program_id, amount: w.amount.toLocaleString(localeFor(scenario.region)) })),
  }
}

export function PassApp({ programs }: { programs: { us: LabProgram[]; in: LabProgram[] } }) {
  const lab = useLabState()
  const router = useRouter()
  const pathname = usePathname()
  const reduce = useReducedMotion() ?? false
  const rootRef = useRef<HTMLDivElement>(null)
  usePaperNoise(rootRef)

  const [region, setRegion] = useState<'us' | 'in'>('us')
  const [answers, setAnswers] = useState<Answers>(emptyAnswers)
  const [mode, setMode] = useState<'ask' | 'all' | 'results'>('ask')
  const [step, setStep] = useState<Step>('from')
  const [status, setStatus] = useState<ResultStatus>('loading')
  const [options, setOptions] = useState<TransferOption[] | null>(null)
  const [interacted, setInteracted] = useState(false)
  const searchId = useRef(0)

  // Preview states (?view=…) take over the screen with a real scenario.
  const labActive = lab.view !== 'empty'
  const shown = labActive
    ? {
        region: lab.scenario.region,
        answers: scenarioAnswers(lab.scenario),
        mode: 'results' as const,
        status: (lab.view === 'loading' ? 'loading' : lab.view === 'error' ? 'error' : 'done') as ResultStatus,
        options: lab.options,
      }
    : { region, answers, mode, status, options }

  const regionPrograms = programs[shown.region]
  const programsById = useMemo(() => new Map([...programs.us, ...programs.in].map((p) => [p.id, p])), [programs])

  const seatFor = (programId: string): LiveSeatState => (labActive ? lab.seatFor(programId) : { status: 'not_checked' })
  const exampleFor = (index: number) =>
    labActive && index === 0 ? { seat: EXAMPLE_SEATS.includes(lab.seatKey), bonus: lab.bonus } : { seat: false, bonus: false }

  function leaveLab(next: Answers, nextRegion: 'us' | 'in') {
    setAnswers(next)
    setRegion(nextRegion)
    if (labActive) router.replace(pathname, { scroll: false })
  }

  async function runSearch(a: Answers, r: 'us' | 'in') {
    const id = ++searchId.current
    setMode('results')
    setStatus('loading')
    setOptions(null)
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
    // Let the pass "print" for a moment even when the answer is instant.
    const minimum = new Promise((resolve) => setTimeout(resolve, reduce ? 0 : 1300))
    try {
      const [result] = await Promise.all([
        fetchTransferOptions(r, validWallet(a.wallet), { origin: a.origin, destination: a.destination, date: a.date, cabin: a.cabin, passengers: a.passengers }),
        minimum,
      ])
      if (id !== searchId.current) return
      setOptions(result)
      setStatus('done')
    } catch {
      await minimum
      if (id !== searchId.current) return
      setStatus('error')
    }
  }

  function goTo(target: Step) {
    leaveLab(shown.answers, shown.region)
    setInteracted(true)
    setMode('ask')
    setStep(target)
  }

  function advance(from: Step, next: Answers) {
    setInteracted(true)
    const after = nextStep(from)
    if (after === 'done') {
      void runSearch(next, region)
      return
    }
    // Skip questions already answered (e.g. coming back from an edit chip).
    const pending = firstUnanswered(next)
    setStep(pending === 'done' ? 'wallet' : STEPS.indexOf(pending) > STEPS.indexOf(after) ? after : pending)
  }

  const update = (patch: Partial<Answers>) => setAnswers((current) => ({ ...current, ...patch }))

  const motionProps = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.12 } }
    : {
        initial: { opacity: 0, y: 34, filter: 'blur(6px)' },
        animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
        exit: { opacity: 0, y: -26, filter: 'blur(4px)' },
        transition: { type: 'spring' as const, stiffness: 240, damping: 26 },
      }

  const a = shown.answers
  const chipsFor = (exclude: Step | null) =>
    STEPS.filter((s) => s !== exclude && isAnswered(s, a)).map((s, i) => {
      const tilt = ['-1.4deg', '0.8deg', '-0.6deg', '1.1deg'][i % 4]
      const cabinCode = CABINS.find((c) => c.value === a.cabin)?.code
      const label =
        s === 'from' ? (
          <>
            From <b>{a.origin}</b>
          </>
        ) : s === 'to' ? (
          <>
            To <b>{a.destination}</b>
          </>
        ) : s === 'when' ? (
          <>
            <b>{ticketDate(a.date, shown.region)}</b> · {cabinCode} · {a.passengers} pax
          </>
        ) : (
          <>
            Wallet <b>{validWallet(a.wallet).length}</b>
          </>
        )
      return (
        <button key={s} type="button" className="chip" style={{ '--tilt': tilt } as React.CSSProperties} onClick={() => goTo(s)} aria-label={`Edit: ${QUESTIONS[s]}`}>
          {label}
        </button>
      )
    })

  const current = STEPS.indexOf(step)

  return (
    <div ref={rootRef} className="pmx-pass">
      <header className="shell">
        <div className="top">
          <span className="brand">
            Points<em>Max</em>
          </span>
          <div className="top-actions">
            <div className="region" role="group" aria-label="Region">
              {(['us', 'in'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={shown.region === r}
                  onClick={() => {
                    if (r === shown.region) return
                    leaveLab({ ...shown.answers, wallet: [] }, r)
                    setMode('ask')
                    setStep(firstUnanswered({ ...shown.answers, wallet: [] }) === 'done' ? 'wallet' : 'from')
                  }}
                >
                  {r === 'us' ? 'US' : 'IN'}
                </button>
              ))}
            </div>
            {shown.mode === 'results' ? (
              <button type="button" className="ghost" onClick={() => goTo('from')}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Change trip
              </button>
            ) : (
              <button type="button" className="ghost" onClick={() => setMode(mode === 'all' ? 'ask' : 'all')}>
                {mode === 'all' ? <MessageSquareText className="h-3.5 w-3.5" aria-hidden /> : <LayoutList className="h-3.5 w-3.5" aria-hidden />}
                {mode === 'all' ? 'One at a time' : 'Edit all'}
              </button>
            )}
          </div>
        </div>

        {shown.mode === 'ask' && (
          <div className="progress">
            <ol aria-label={`Question ${current + 1} of ${STEPS.length}`}>
              {STEPS.map((s, i) => (
                <li key={s} data-state={i < current ? 'done' : i === current ? 'current' : 'todo'}>
                  <motion.span
                    animate={i === current && !reduce ? { y: [0, -2, 0], rotate: [0, -6, 0] } : undefined}
                    transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                    style={{ display: 'grid' }}
                  >
                    <Plane className="h-3.5 w-3.5" aria-hidden />
                  </motion.span>
                </li>
              ))}
            </ol>
            <span className="count" aria-hidden>
              {current + 1} / {STEPS.length}
            </span>
          </div>
        )}

        {(shown.mode === 'results' || (shown.mode === 'ask' && current > 0)) && <div className="chips">{chipsFor(shown.mode === 'ask' ? step : null)}</div>}
      </header>

      <main className="shell">
        {shown.mode === 'results' && (
          <Results
            status={shown.status}
            options={shown.options}
            answers={a}
            region={shown.region}
            programsById={programsById}
            seatFor={(id) => seatFor(id)}
            exampleFor={exampleFor}
            reduce={reduce}
            onRetry={() => {
              leaveLab(a, shown.region)
              void runSearch(a, shown.region)
            }}
            onEditWallet={() => goTo('wallet')}
            aside={<WalletAside answers={a} region={shown.region} programsById={programsById} onEdit={() => goTo('wallet')} />}
          />
        )}

        {shown.mode === 'all' && (
          <div className="stage">
          <section className="ask">
            <h1 className="question" style={{ fontSize: 'clamp(34px, 5.6vw, 64px)', maxWidth: '18ch' }}>
              Your <em>ticket</em>, all at once.
            </h1>
            <form
              className="ticket-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (firstUnanswered(answers) === 'done') void runSearch(answers, region)
              }}
            >
              <div className="form-grid">
                <AirportField label="From" value={answers.origin} onPick={(c) => update({ origin: c })} exclude={answers.destination} />
                <AirportField label="To" value={answers.destination} onPick={(c) => update({ destination: c })} exclude={answers.origin} />
                <div className="span-2">
                  <When value={answers} onChange={update} />
                </div>
                <div className="span-2">
                  <span className="field-label">Wallet</span>
                  <WalletEditor programs={regionPrograms} wallet={answers.wallet} onChange={(wallet) => update({ wallet })} region={region} />
                </div>
              </div>
              <div className="step-nav">
                <button type="submit" className="cta" disabled={firstUnanswered(answers) !== 'done'}>
                  Print my boarding passes <ArrowRight className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </form>
          </section>
            <aside className="aside">
              <LivePass
                answers={answers}
                step={(() => { const s = firstUnanswered(answers); return s === 'done' ? 'wallet' : s })()}
                region={region}
                programsById={programsById}
                reduce={reduce}
              />
            </aside>
          </div>
        )}

        {shown.mode === 'ask' && (
          <div className="stage">
          <AnimatePresence mode="wait" initial={false}>
            <motion.section key={step} className="ask" {...motionProps}>
              <h1 className="question">
                {QUESTION_PARTS[step][0]}
                <em>{QUESTION_PARTS[step][1]}</em>
                {QUESTION_PARTS[step][2]}
              </h1>
              <p className="hint" data-optional={step === 'from' || step === 'to' ? '' : undefined}>
                {HINTS[step]}
              </p>

              <form
                className="answer"
                onSubmit={(event) => {
                  event.preventDefault()
                  if (isAnswered(step, answers)) advance(step, answers)
                }}
              >
                {step === 'from' && (
                  <AirportField
                    label="From"
                    value={answers.origin}
                    autoFocus={interacted}
                    exclude={answers.destination}
                    onPick={(code) => {
                      const next = { ...answers, origin: code }
                      setAnswers(next)
                      advance('from', next)
                    }}
                  />
                )}
                {step === 'to' && (
                  <AirportField
                    label="To"
                    value={answers.destination}
                    autoFocus
                    exclude={answers.origin}
                    onPick={(code) => {
                      const next = { ...answers, destination: code }
                      setAnswers(next)
                      advance('to', next)
                    }}
                  />
                )}
                {step === 'when' && <When value={answers} onChange={update} autoFocus />}
                {step === 'wallet' && (
                  <WalletEditor programs={regionPrograms} wallet={answers.wallet} onChange={(wallet) => update({ wallet })} region={region} autoFocus />
                )}

                <div className="step-nav">
                  {previousStep(step) && (
                    <button type="button" className="link-btn" onClick={() => setStep(previousStep(step)!)}>
                      <ArrowLeft className="h-4 w-4" aria-hidden /> Back
                    </button>
                  )}
                  <button type="submit" className="cta" disabled={!isAnswered(step, answers)}>
                    {step === 'wallet' ? 'Print my boarding passes' : 'Continue'} <ArrowRight className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </form>
            </motion.section>
          </AnimatePresence>
            <aside className="aside">
              <LivePass answers={answers} step={step} region={region} programsById={programsById} reduce={reduce} />
            </aside>
          </div>
        )}
      </main>
    </div>
  )
}

function When({ value, onChange, autoFocus }: { value: Answers; onChange: (patch: Partial<Answers>) => void; autoFocus?: boolean }) {
  return <WhenFieldsInner date={value.date} minDate={TODAY} cabin={value.cabin} passengers={value.passengers} onChange={onChange} autoFocus={autoFocus} />
}
