'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Moon, Plane, Sun } from 'lucide-react'
import type { LiveSeatState } from '@/lib/live-seats'
import { SCENARIOS, type ScenarioId } from '../_kit/scenarios'
import type { Cabin, LabProgram, TransferOption } from '../_kit/types'
import { fetchTransferOptions, useLabState } from '../_kit/use-lab-state'
import { makeShortName } from './flap'
import { IdleBoard, LoadingBoard, MessageBoard, ResultsBoard } from './BoardPanel'
import { TokenSheet, cabinLabel, type SheetKind } from './TokenSheet'

type Balance = { program_id: string; amount: number | null }
type Run = { status: 'idle' } | { status: 'loading' } | { status: 'error' } | { status: 'results'; options: TransferOption[] }
type Sheet = { kind: SheetKind; index?: number } | null

const DEFAULT_DATE = SCENARIOS.many.trip.date

function shortDate(iso: string): string {
  if (!iso) return ''
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

/** A small grain texture, drawn once in the browser (no image file, no network). */
function useNoise(): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 180
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const image = ctx.createImageData(180, 180)
    for (let i = 0; i < image.data.length; i += 4) {
      const v = Math.random() * 255
      image.data[i] = image.data[i + 1] = image.data[i + 2] = v
      image.data[i + 3] = 255
    }
    ctx.putImageData(image, 0, 0)
    const data = canvas.toDataURL('image/png')
    const timer = window.setTimeout(() => setUrl(`url(${data})`), 0)
    return () => window.clearTimeout(timer)
  }, [])
  return url
}

/** Wall clock for the header and "seen N min ago"; 0 until mounted. */
function useNow(): number {
  const [now, setNow] = useState(0)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = window.setTimeout(tick, 0)
    const timer = window.setInterval(tick, 1000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [])
  return now
}

export function BoardScreen({ programs }: { programs: { us: LabProgram[]; in: LabProgram[] } }) {
  const params = useSearchParams()
  const lab = useLabState()
  const scenarioParam = params.get('scenario') as ScenarioId | null
  const prefill = scenarioParam && SCENARIOS[scenarioParam] ? SCENARIOS[scenarioParam] : null

  const [region, setRegion] = useState<'us' | 'in'>(() => prefill?.region ?? (params.get('region') === 'in' ? 'in' : 'us'))
  const [balances, setBalances] = useState<Balance[]>(() => prefill?.wallet.map((w) => ({ program_id: w.program_id, amount: w.amount })) ?? [{ program_id: '', amount: null }])
  const [origin, setOrigin] = useState(prefill?.trip.origin ?? '')
  const [destination, setDestination] = useState(prefill?.trip.destination ?? '')
  const [date, setDate] = useState(prefill?.trip.date ?? DEFAULT_DATE)
  const [cabin, setCabin] = useState<Cabin>(prefill?.trip.cabin ?? 'business')
  const [passengers, setPassengers] = useState(prefill?.trip.passengers ?? 1)
  const [sheet, setSheet] = useState<Sheet>(null)
  const [run, setRun] = useState<Run>({ status: 'idle' })
  const [checks, setChecks] = useState<Record<string, LiveSeatState>>({})
  const [theme, setTheme] = useState<'light' | 'dark' | null>(() => {
    const t = params.get('theme')
    return t === 'light' || t === 'dark' ? t : null
  })
  const noise = useNoise()
  const now = useNow()
  const boardRef = useRef<HTMLElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  // Paint the page behind the board in the board's colour, so overscroll never flashes white.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const html = document.documentElement
    const before = { html: html.style.background, body: document.body.style.background }
    const paint = () => {
      const bg = getComputedStyle(root).getPropertyValue('--b-bg').trim()
      html.style.background = bg
      document.body.style.background = bg
    }
    paint()
    const media = window.matchMedia('(prefers-color-scheme: light)')
    media.addEventListener('change', paint)
    return () => {
      media.removeEventListener('change', paint)
      html.style.background = before.html
      document.body.style.background = before.body
    }
  }, [theme])

  const list = programs[region]
  const locale = region === 'in' ? 'en-IN' : 'en-US'
  const fmt = useMemo(() => (n: number) => n.toLocaleString(locale), [locale])
  const shortName = useMemo(() => makeShortName([...programs.us, ...programs.in]), [programs])
  const byId = useMemo(() => new Map(list.map((p) => [p.id, p])), [list])

  const valid = balances.filter((b) => b.program_id && b.amount && b.amount > 0) as Array<{ program_id: string; amount: number }>
  const missing = valid.length === 0 ? 'Add your points' : !origin ? 'Pick where you fly from' : !destination ? "Pick where you're going" : null
  const tripText = `${origin || '???'} → ${destination || '???'} · ${cabinLabel(cabin)} · ${passengers} pax · ${shortDate(date)}`

  async function search(event?: React.FormEvent) {
    event?.preventDefault()
    if (missing) return
    setRun({ status: 'loading' })
    setChecks({})
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(() => boardRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 60)
    try {
      const options = await fetchTransferOptions(region, valid, { origin, destination, date, cabin, passengers })
      setRun({ status: 'results', options })
    } catch {
      setRun({ status: 'error' })
    }
  }

  /** Live seats need the PointsMax browser extension, which this preview doesn't have. */
  function checkSeats(programId: string) {
    setChecks((c) => ({ ...c, [programId]: { status: 'checking' } }))
    window.setTimeout(() => {
      setChecks((c) => ({ ...c, [programId]: { status: 'failed', reason: 'Live seats need the PointsMax browser extension (coming soon). Use the airline search link meanwhile.' } }))
    }, 2200)
  }

  const labDriven = run.status === 'idle'
  const view: 'idle' | 'loading' | 'results' | 'error' = labDriven
    ? lab.view === 'empty' ? 'idle' : lab.view
    : run.status
  const options = labDriven ? lab.options : run.status === 'results' ? run.options : null
  const seatFor = (id: string): LiveSeatState => checks[id] ?? (labDriven ? lab.seatFor(id) : { status: 'not_checked' })
  const isExample = (id: string) => labDriven && !checks[id] && lab.isExample(id)

  const setBalance = (index: number, patch: Partial<Balance>) =>
    setBalances((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))

  function switchRegion(next: 'us' | 'in') {
    if (next === region) return
    setRegion(next)
    setBalances([{ program_id: '', amount: null }])
    setRun({ status: 'idle' })
    setChecks({})
  }

  // After one token, guide to the next empty one.
  function after(kind: SheetKind, index = 0) {
    if (kind === 'program' && !balances[index]?.amount) return setSheet({ kind: 'points', index })
    if ((kind === 'points' || kind === 'program') && !origin) return setSheet({ kind: 'from' })
    if (kind === 'from' && !destination) return setSheet({ kind: 'to' })
    setSheet(null)
  }

  const token = (kind: SheetKind, text: string, empty: boolean, label: string, index?: number, swatch?: string | null) => (
    <button
      type="button"
      className="b-token"
      data-empty={empty}
      aria-haspopup="dialog"
      aria-label={label}
      onClick={() => setSheet({ kind, index })}
    >
      {swatch && <i className="b-swatch" style={{ background: swatch, color: swatch }} aria-hidden />}
      {text}
    </button>
  )

  return (
    <div className="pmx-board" ref={rootRef} data-theme={theme ?? undefined} style={noise ? ({ ['--b-noise' as string]: noise } as React.CSSProperties) : undefined}>
      <header className="b-shell b-header">
        <Link className="b-logo" href="/lab/board" aria-label="PointsMax">
          <span className="b-logo-mark"><Plane size={17} strokeWidth={2.6} aria-hidden /></span>
          POINTSMAX
        </Link>
        <div className="b-header-right">
          <span className="b-clock" aria-hidden>
            <small>Local</small>
            <span>
              {now > 0 ? String(new Date(now).getHours()).padStart(2, '0') : '--'}
              <span className="b-colon">:</span>
              {now > 0 ? String(new Date(now).getMinutes()).padStart(2, '0') : '--'}
            </span>
          </span>
          <Link className="b-link" href={`/${region}/profile`}>Wallet</Link>
          <div className="b-pills" role="group" aria-label="Region">
            <button type="button" className="b-pill" aria-pressed={region === 'us'} onClick={() => switchRegion('us')}>US</button>
            <button type="button" className="b-pill" aria-pressed={region === 'in'} onClick={() => switchRegion('in')}>IN</button>
          </div>
          <button
            type="button"
            className="b-icon-btn"
            aria-label="Switch light or dark board"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : t === 'dark' ? 'light' : window.matchMedia('(prefers-color-scheme: light)').matches ? 'dark' : 'light'))}
          >
            <Sun size={16} className="b-sun" aria-hidden />
            <Moon size={16} className="b-moon" aria-hidden />
          </button>
        </div>
      </header>

      <main>
        <form className="b-shell b-hero" onSubmit={search}>
          <h1 className="b-kicker">What can your points book?</h1>
          <p className="b-sentence">
            <span className="b-word">I have </span>
            {balances.map((b, i) => {
              const program = byId.get(b.program_id)
              const unit = program?.kind === 'airline' ? 'miles' : 'points'
              return (
                <Fragment key={i}>
                  {i > 0 && <span className="b-word"> and </span>}
                  {token('points', b.amount ? fmt(b.amount) : 'how many', !b.amount, `Points${b.amount ? `: ${fmt(b.amount)}` : ', not set'}`, i)}{' '}
                  {token('program', program ? program.short_name : 'which card', !program, `Program${program ? `: ${program.name}` : ', not set'}`, i, program?.color_hex)}
                  <span className="b-word"> {unit}{i === balances.length - 1 ? '.' : ''}</span>
                </Fragment>
              )
            })}
            <span className="b-word"> Flying </span>
            {token('from', origin || 'from', !origin, `From${origin ? `: ${origin}` : ', not set'}`)}
            <span className="b-word"> → </span>
            {token('to', destination || 'to', !destination, `To${destination ? `: ${destination}` : ', not set'}`)}
            <span className="b-word"> in </span>
            {token('cabin', cabinLabel(cabin), false, `Cabin: ${cabinLabel(cabin)}`)}
            <span className="b-word"> for </span>
            {token('pax', `${passengers} ${passengers === 1 ? 'traveller' : 'travellers'}`, false, `Travellers: ${passengers}`)}
            <span className="b-word"> on </span>
            {token('date', shortDate(date), false, `Date: ${shortDate(date)}`)}
            <span className="b-word">.</span>
          </p>
          <div className="b-go-row">
            <button type="submit" className="b-go" disabled={Boolean(missing) || run.status === 'loading'}>
              {run.status === 'loading' ? 'Checking the board…' : 'Show departures'} <Plane size={22} strokeWidth={2.4} aria-hidden />
            </button>
            <button
              type="button"
              className="b-add"
              onClick={() => {
                setBalances((rows) => [...rows, { program_id: '', amount: null }])
                setSheet({ kind: 'program', index: balances.length })
              }}
            >
              + Add a balance
            </button>
            {missing && <span className="b-hint" role="status">{missing}</span>}
          </div>
        </form>

        <section className="b-shell b-board-wrap" ref={boardRef} aria-live="polite" aria-label="Departures board">
          {view === 'idle' && <IdleBoard />}
          {view === 'loading' && <LoadingBoard trip={tripText} />}
          {view === 'error' && (
            <MessageBoard
              title="Departures"
              flap="board offline"
              message="Something went wrong reading the transfer partners. Nothing was saved; please try again."
              action={<button type="button" className="b-btn b-btn-solid" onClick={() => search()} disabled={Boolean(missing)}>Try again</button>}
            />
          )}
          {view === 'results' && options && options.length === 0 && (
            <MessageBoard
              title="Departures"
              flap="no departures"
              message={`These points don't transfer to an airline in the ${region === 'in' ? 'India' : 'US'} catalog. Try card points such as ${region === 'in' ? 'HDFC, Axis or Amex' : 'Chase, Amex or Capital One'}.`}
            />
          )}
          {view === 'results' && !options && <LoadingBoard trip={tripText} />}
          {view === 'results' && options && options.length > 0 && (
            <ResultsBoard
              key={options.map((o) => o.program_id).join(',')}
              options={options}
              trip={tripText}
              region={region}
              fmt={fmt}
              shortName={shortName}
              now={now}
              seatFor={seatFor}
              isExample={isExample}
              onCheckSeats={checkSeats}
            />
          )}
        </section>
      </main>

      {sheet && (() => {
        const close = () => setSheet(null)
        const index = sheet.index ?? 0
        // A fresh editor for every token, so one sheet's typing never leaks into the next.
        const key = `${sheet.kind}-${index}`
        switch (sheet.kind) {
          case 'points':
            return <TokenSheet key={key} kind="points" locale={locale} onClose={close} value={balances[index]?.amount ?? null} onDone={(amount) => { setBalance(index, { amount }); after('points', index) }} />
          case 'program':
            return (
              <TokenSheet
                key={key}
                kind="program"
                locale={locale}
                onClose={() => {
                  setBalances((rows) => (rows.length > 1 ? rows.filter((r, i) => i !== index || r.program_id || r.amount) : rows))
                  close()
                }}
                value={balances[index]?.program_id ?? ''}
                programs={list}
                onDone={(id) => { setBalance(index, { program_id: id }); after('program', index) }}
                onRemove={balances.length > 1 ? () => { setBalances((rows) => rows.filter((_, i) => i !== index)); close() } : undefined}
              />
            )
          case 'from':
            return <TokenSheet key={key} kind="from" locale={locale} onClose={close} value={origin} onDone={(iata) => { setOrigin(iata); after('from') }} />
          case 'to':
            return <TokenSheet key={key} kind="to" locale={locale} onClose={close} value={destination} onDone={(iata) => { setDestination(iata); after('to') }} />
          case 'cabin':
            return <TokenSheet key={key} kind="cabin" locale={locale} onClose={close} value={cabin} onDone={(c) => { setCabin(c); close() }} />
          case 'pax':
            return <TokenSheet key={key} kind="pax" locale={locale} onClose={close} value={passengers} onDone={(n) => { setPassengers(n); close() }} />
          case 'date':
            return <TokenSheet key={key} kind="date" locale={locale} onClose={close} value={date} min={now > 0 ? new Date(now).toISOString().slice(0, 10) : date} onDone={(d) => { setDate(d); close() }} />
        }
      })()}
    </div>
  )
}
