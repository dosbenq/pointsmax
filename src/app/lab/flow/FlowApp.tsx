'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeftRight, ArrowRight, Minus, Moon, Plus, RotateCcw, Sun } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { LiveSeatState } from '@/lib/live-seats'
import { fetchTransferOptions, useLabState } from '../_kit/use-lab-state'
import type { Cabin, LabProgram, TransferOption, Trip, WalletEntry } from '../_kit/types'
import { AddPointsSheet } from './AddPointsSheet'
import { AirportField } from './AirportField'
import { DestinationCard } from './Destination'
import { FlowDiagram, FlowSkeleton, TeaserFlow } from './FlowDiagram'
import type { WalletSource } from './flow-layout'
import { CABINS, formatNumber, programColor, shortDate, type Region } from './format'
import { useMediaQuery } from './hooks'
import { WalletCards, type WalletItem } from './Wallet'

type Programs = { us: LabProgram[]; in: LabProgram[] }

type Run =
  | { status: 'idle' }
  | { status: 'loading'; region: Region; wallet: WalletItem[]; trip: Trip }
  | { status: 'done'; region: Region; wallet: WalletItem[]; trip: Trip; options: TransferOption[] }
  | { status: 'error'; region: Region; wallet: WalletItem[]; trip: Trip }

type Filter = 'all' | 'bonus' | 'instant'

function defaultDate(): string {
  // Matches the lab scenarios: about two months out.
  return new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10)
}

export function FlowApp({
  programs,
  initialRegion,
  initial,
  hasLab,
}: {
  programs: Programs
  initialRegion: Region
  initial: { wallet: WalletEntry[]; trip: Trip } | null
  hasLab: boolean
}) {
  const lab = useLabState()
  const reduce = useReducedMotion()
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  const [scheme, setScheme] = useState<'system' | 'light' | 'dark'>('system')
  const dark = scheme === 'system' ? prefersDark : scheme === 'dark'

  const [region, setRegion] = useState<Region>(initialRegion)
  const [wallet, setWallet] = useState<WalletItem[]>(initial?.wallet ?? [])
  const [origin, setOrigin] = useState(initial?.trip.origin ?? '')
  const [destination, setDestination] = useState(initial?.trip.destination ?? '')
  const [date, setDate] = useState(() => initial?.trip.date ?? defaultDate())
  const [cabin, setCabin] = useState<Cabin>(initial?.trip.cabin ?? 'business')
  const [passengers, setPassengers] = useState(initial?.trip.passengers ?? 1)
  const [sheet, setSheet] = useState<{ key: number; editing: WalletItem | null } | null>(null)
  const [run, setRun] = useState<Run>({ status: 'idle' })
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [highlight, setHighlight] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const resultsRef = useRef<HTMLElement>(null)

  const regionPrograms = programs[region]
  const programById = useMemo(() => new Map([...programs.us, ...programs.in].map((p) => [p.id, p])), [programs])
  const walletInRegion = wallet.filter((w) => regionPrograms.some((p) => p.id === w.program_id))
  const canSearch = origin.length === 3 && destination.length === 3 && origin !== destination && Boolean(date) && walletInRegion.length > 0

  // What to show: a real search once one has run, otherwise the lab preview state.
  const shown = useMemo(() => {
    if (run.status !== 'idle') return run
    if (!hasLab || lab.view === 'empty') return null
    const base = { region: lab.scenario.region, wallet: lab.scenario.wallet, trip: lab.scenario.trip }
    if (lab.view === 'loading') return { status: 'loading' as const, ...base }
    if (lab.view === 'error') return { status: 'error' as const, ...base }
    if (!lab.options) return { status: 'loading' as const, ...base }
    return { status: 'done' as const, ...base, options: lab.options }
  }, [run, hasLab, lab.view, lab.scenario, lab.options])

  const usingLab = run.status === 'idle' && hasLab
  const seatFor = (programId: string): LiveSeatState => (usingLab ? lab.seatFor(programId) : { status: 'not_checked' })
  const isExample = (programId: string) => usingLab && lab.isExample(programId)

  async function search(event?: React.FormEvent) {
    event?.preventDefault()
    if (!canSearch) return
    const trip: Trip = { origin, destination, date, cabin, passengers }
    const snapshot = walletInRegion.map((w) => ({ ...w }))
    setRun({ status: 'loading', region, wallet: snapshot, trip })
    setFilter('all')
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }))
    try {
      const options = await fetchTransferOptions(region, snapshot, trip)
      setRun({ status: 'done', region, wallet: snapshot, trip, options })
      setExpanded(new Set())
      setCollapsed(new Set())
    } catch {
      setRun({ status: 'error', region, wallet: snapshot, trip })
    }
  }

  function saveBalance(programId: string, amount: number) {
    setWallet((current) => {
      const exists = current.some((w) => w.program_id === programId)
      return exists ? current.map((w) => (w.program_id === programId ? { ...w, amount } : w)) : [...current, { program_id: programId, amount }]
    })
    setSheet(null)
  }

  function removeBalance(programId: string) {
    setWallet((current) => current.filter((w) => w.program_id !== programId))
    setSheet(null)
  }

  function selectTarget(programId: string) {
    setExpanded((current) => new Set(current).add(programId))
    setCollapsed((c) => { const n = new Set(c); n.delete(programId); return n })
    setHighlight(programId)
    setFilter('all')
    setTimeout(() => setHighlight((h) => (h === programId ? null : h)), 1800)
    requestAnimationFrame(() =>
      document.getElementById(`card-${programId}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }),
    )
  }

  const resultRegion = shown ? shown.region : region
  const flowWallet: WalletSource[] = (shown ? shown.wallet : walletInRegion).map((w) => {
    const p = programById.get(w.program_id)
    return { program_id: w.program_id, amount: w.amount, name: p?.short_name ?? p?.name ?? 'Points', color: programColor(p?.color_hex), unit: p?.kind === 'airline' ? 'mi' : 'pts' }
  })
  const sourceColors = new Map(flowWallet.map((w) => [w.program_id, w.color]))

  const options = shown?.status === 'done' ? shown.options : null
  // The first airline opens by default; the person can close it.
  const isOpen = (id: string) => !collapsed.has(id) && (expanded.has(id) || options?.[0]?.program_id === id)
  const hasBonus = options?.some((o) => o.paths.some((p) => p.bonus_pct)) ?? false
  const hasInstant = options?.some((o) => o.paths.some((p) => p.is_instant)) ?? false
  const filtered = (options ?? []).filter((o) =>
    filter === 'bonus' ? o.paths.some((p) => p.bonus_pct) : filter === 'instant' ? o.paths.some((p) => p.is_instant) : true,
  )
  const walletTotal = flowWallet.reduce((s, w) => s + w.amount, 0)
  const exampleTarget = options?.[0] && isExample(options[0].program_id) ? options[0].program_id : null

  const tripTag = (trip: Trip) => {
    const cabinLabel = CABINS.find((c) => c.value === trip.cabin)?.label ?? trip.cabin
    return `${trip.origin} → ${trip.destination} · ${shortDate(trip.date, resultRegion)} · ${cabinLabel} · ${trip.passengers} traveller${trip.passengers === 1 ? '' : 's'}`
  }

  return (
    <div className="pmx-flow" data-scheme={scheme === 'system' ? undefined : scheme}>
      <div className="f-aurora" aria-hidden><span /><span /><span /><span /></div>
      <div className="f-grain" aria-hidden />

      <div className="f-shell">
        <header className="f-top">
          <span className="f-brand"><span className="f-brand-mark" aria-hidden />PointsMax</span>
          <div className="f-top-actions">
            <div className="f-seg" role="radiogroup" aria-label="Region">
              {(['us', 'in'] as const).map((r) => (
                <button key={r} type="button" role="radio" aria-checked={region === r} onClick={() => setRegion(r)}>
                  {region === r && <motion.span layoutId="f-region-pill" className="f-seg-pill" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                  {r === 'us' ? 'US' : 'India'}
                </button>
              ))}
            </div>
            <button type="button" className="f-icon-btn" onClick={() => setScheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Use light theme' : 'Use dark theme'}>
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <section className="f-hero">
          <motion.h1
            className="f-h1"
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          >
            What can your <span className="f-grad">points</span> book?
          </motion.h1>
          <p className="f-lede">Add your points and a trip. See every airline they can become, with exact transfer ratios.</p>
        </section>

        <div className="f-builder">
          <div>
            <WalletCards
              items={walletInRegion}
              programs={programById}
              region={region}
              onAdd={() => setSheet({ key: Date.now(), editing: null })}
              onEdit={(id) => setSheet({ key: Date.now(), editing: wallet.find((w) => w.program_id === id) ?? null })}
            />
            {!shown && (
              <div className="f-teaser-wrap" aria-hidden>
                <TeaserFlow />
                <p>Your points on the left, every airline program they can reach on the right.</p>
              </div>
            )}
          </div>

          <form className="f-panel f-trip" onSubmit={search} aria-label="Your trip">
            <p className="f-section-label" style={{ margin: 0 }}><span>Your trip</span></p>
            <div className="f-route">
              <AirportField label="From" value={origin} onChange={setOrigin} placeholder="Origin" />
              <AirportField label="To" value={destination} onChange={setDestination} placeholder="Destination" />
              <button
                type="button"
                className="f-swap"
                aria-label="Swap origin and destination"
                onClick={() => {
                  setOrigin(destination)
                  setDestination(origin)
                }}
              >
                <ArrowLeftRight size={15} />
              </button>
            </div>
            <div className="f-row">
              <div className="f-field">
                <label htmlFor="f-date">Date</label>
                <input id="f-date" className="f-date-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="f-field" role="group" aria-labelledby="f-trav-label">
                <span id="f-trav-label" className="f-field-label">Travellers</span>
                <div className="f-stepper">
                  <button type="button" aria-label="Fewer travellers" disabled={passengers <= 1} onClick={() => setPassengers((n) => Math.max(1, n - 1))}><Minus size={14} /></button>
                  <output aria-live="polite">{passengers}</output>
                  <button type="button" aria-label="More travellers" disabled={passengers >= 9} onClick={() => setPassengers((n) => Math.min(9, n + 1))}><Plus size={14} /></button>
                </div>
              </div>
            </div>
            <div className="f-seg f-cabins" role="radiogroup" aria-label="Cabin">
              {CABINS.map((c) => (
                <button key={c.value} type="button" role="radio" aria-checked={cabin === c.value} onClick={() => setCabin(c.value)}>
                  {cabin === c.value && <motion.span layoutId="f-cabin-pill" className="f-seg-pill" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                  {c.short}
                </button>
              ))}
            </div>
            <button type="submit" className="f-cta" disabled={!canSearch || run.status === 'loading'}>
              {run.status === 'loading' ? 'Mapping your routes…' : 'Show where my points go'} <ArrowRight size={18} aria-hidden />
            </button>
            {!canSearch && (
              <p className="f-hint">
                {walletInRegion.length === 0 ? 'Add the points you have to start.' : origin.length !== 3 || destination.length !== 3 ? 'Pick where you’re flying from and to.' : 'Origin and destination must differ.'}
              </p>
            )}
          </form>
        </div>

        <section ref={resultsRef} className="f-results" aria-live="polite" aria-busy={shown?.status === 'loading'}>
          <AnimatePresence mode="wait">
            {shown?.status === 'loading' && (
              <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="f-results-head">
                  <span className="f-trip-tag">{tripTag(shown.trip)}</span>
                  <h2 className="f-h2 f-loading-title"><span className="f-spinner" aria-hidden /> Mapping where your points can go…</h2>
                </div>
                <div className="f-panel f-diagram"><FlowSkeleton /></div>
                <div className="f-dest-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="f-skel-card" />)}</div>
              </motion.div>
            )}

            {shown?.status === 'error' && (
              <motion.div key="error" className="f-panel f-empty" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <h3>We couldn’t load the transfer options</h3>
                <p>Nothing was saved or sent anywhere. Check your connection and try again.</p>
                <button type="button" className="f-ghost-btn" style={{ padding: '10px 16px' }} onClick={() => void search()} disabled={!canSearch}>
                  <RotateCcw size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />Try again
                </button>
              </motion.div>
            )}

            {shown?.status === 'done' && options && options.length === 0 && (
              <motion.div key="none" className="f-panel f-empty" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <svg width="220" height="70" viewBox="0 0 220 70" aria-hidden>
                  <rect x="6" y="14" width="62" height="40" rx="9" fill="var(--f-line-strong)" />
                  <path d="M74 34 C 110 34, 110 34, 150 34" stroke="var(--f-muted)" strokeWidth="2" strokeDasharray="4 6" fill="none" />
                  <circle cx="176" cy="34" r="20" fill="none" stroke="var(--f-line-strong)" strokeWidth="2" strokeDasharray="3 5" />
                  <text x="176" y="40" textAnchor="middle" fontSize="18" fontWeight="700" fill="var(--f-muted)">?</text>
                </svg>
                <h3>These points don’t transfer to an airline</h3>
                <p>
                  {resultRegion === 'in'
                    ? 'Card points like HDFC, Axis or Amex India move to airline programs. Add some to your wallet to see where they can go.'
                    : 'Card points like Chase, Amex, Capital One, Citi or Bilt move to airline programs. Add some to your wallet to see where they can go.'}
                </p>
                <button type="button" className="f-ghost-btn" style={{ padding: '10px 16px' }} onClick={() => setSheet({ key: Date.now(), editing: null })}>
                  Add card points
                </button>
              </motion.div>
            )}

            {shown?.status === 'done' && options && options.length > 0 && (
              <motion.div key={`done-${options.length}-${shown.trip.origin}${shown.trip.destination}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="f-results-head">
                  <span className="f-trip-tag">{tripTag(shown.trip)}</span>
                  <h2 className="f-h2">
                    {formatNumber(walletTotal, resultRegion)} {flowWallet.every((w) => w.unit === 'mi') ? 'miles' : 'points'} can fly with{' '}
                    <em className="f-grad">{options.length} airline program{options.length === 1 ? '' : 's'}</em>
                  </h2>
                  <p className="f-note">
                    Each ribbon is one option: points move to one airline at a time. Thicker means more miles arrive. Seats aren’t checked yet; each airline’s own search shows what’s open.
                  </p>
                </div>

                <div className="f-panel f-diagram">
                  <FlowDiagram options={options} wallet={flowWallet} region={resultRegion} exampleTargetId={exampleTarget} onSelectTarget={selectTarget} />
                  <div className="f-diagram-foot">
                    <span className="f-legend">
                      <span><i style={{ background: 'linear-gradient(90deg, var(--f-accent-1), var(--f-accent-3))' }} />Your points → airline miles</span>
                      {hasBonus && <span><i style={{ background: '#fdba74' }} />Transfer bonus running</span>}
                    </span>
                    <span>Tap an airline for the details</span>
                  </div>
                </div>

                {(hasBonus || hasInstant) && (
                  <div className="f-seg" role="radiogroup" aria-label="Filter airlines" style={{ marginTop: 18 }}>
                    {(['all', ...(hasBonus ? ['bonus'] : []), ...(hasInstant ? ['instant'] : [])] as Filter[]).map((f) => (
                      <button key={f} type="button" role="radio" aria-checked={filter === f} onClick={() => setFilter(f)}>
                        {filter === f && <motion.span layoutId="f-filter-pill" className="f-seg-pill" />}
                        {f === 'all' ? `All ${options.length}` : f === 'bonus' ? 'With a bonus' : 'Instant transfer'}
                      </button>
                    ))}
                  </div>
                )}

                <div className="f-dest-grid">
                  {filtered.map((option, index) => (
                    <DestinationCard
                      key={option.program_id}
                      option={option}
                      region={resultRegion}
                      index={index}
                      expanded={isOpen(option.program_id)}
                      highlight={highlight === option.program_id}
                      seat={seatFor(option.program_id)}
                      example={isExample(option.program_id)}
                      sourceColors={sourceColors}
                      onToggle={() => {
                        const id = option.program_id
                        if (isOpen(id)) {
                          setCollapsed((c) => new Set(c).add(id))
                          setExpanded((e) => { const n = new Set(e); n.delete(id); return n })
                        } else {
                          setExpanded((e) => new Set(e).add(id))
                          setCollapsed((c) => { const n = new Set(c); n.delete(id); return n })
                        }
                      }}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>

      {canSearch && run.status !== 'loading' && !options && (
        <div className="f-sticky-cta">
          <button type="button" className="f-cta" onClick={() => void search()}>
            Show where my points go <ArrowRight size={18} aria-hidden />
          </button>
        </div>
      )}

      <AnimatePresence>
        {sheet && (
          <AddPointsSheet
            key={sheet.key}
            programs={regionPrograms}
            taken={new Set(walletInRegion.map((w) => w.program_id))}
            region={region}
            editing={sheet.editing}
            onSave={saveBalance}
            onRemove={removeBalance}
            onClose={() => setSheet(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
