'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Delete, Minus, Plus, X } from 'lucide-react'
import allAirports from '@/lib/airports.json'
import type { Cabin, LabProgram } from '../_kit/types'

export type SheetKind = 'points' | 'program' | 'from' | 'to' | 'cabin' | 'pax' | 'date'

const CABINS: Array<{ value: Cabin; label: string }> = [
  { value: 'economy', label: 'Economy' },
  { value: 'premium_economy', label: 'Premium economy' },
  { value: 'business', label: 'Business' },
  { value: 'first', label: 'First' },
]

export function cabinLabel(cabin: Cabin): string {
  return CABINS.find((c) => c.value === cabin)?.label ?? cabin
}

type Airport = { iata: string; name: string; city: string }
const AIRPORTS = allAirports as Airport[]

function matchAirports(query: string): Airport[] {
  const q = query.trim().toLowerCase()
  if (!q) return AIRPORTS.slice(0, 8)
  const exact = AIRPORTS.filter((a) => a.iata.toLowerCase() === q)
  const rest = AIRPORTS.filter((a) => a.iata.toLowerCase() !== q && `${a.iata} ${a.city} ${a.name}`.toLowerCase().includes(q))
  return [...exact, ...rest].slice(0, 8)
}

type Common = { onClose: () => void; locale: string }

type Props = Common &
  (
    | { kind: 'points'; value: number | null; onDone: (value: number | null) => void }
    | { kind: 'program'; value: string; programs: LabProgram[]; onDone: (programId: string) => void; onRemove?: () => void }
    | { kind: 'from' | 'to'; value: string; onDone: (iata: string) => void }
    | { kind: 'cabin'; value: Cabin; onDone: (cabin: Cabin) => void }
    | { kind: 'pax'; value: number; onDone: (n: number) => void }
    | { kind: 'date'; value: string; min: string; onDone: (iso: string) => void }
  )

const TITLES: Record<SheetKind, string> = {
  points: 'How many points?',
  program: 'Which program?',
  from: 'Flying from',
  to: 'Flying to',
  cabin: 'Cabin',
  pax: 'Travellers',
  date: 'Date',
}

/** One editor for every token in the sentence: a bottom sheet on phones, a panel on wider screens. */
export function TokenSheet(props: Props) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const first = panel.current?.querySelector<HTMLElement>('input, button[data-autofocus], [role="option"], button')
    first?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') props.onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <div className="b-backdrop" onClick={props.onClose} aria-hidden />
      <div className="b-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={panel}>
        <div className="b-sheet-head">
          <h2 className="b-sheet-title" id={titleId}>{TITLES[props.kind]}</h2>
          <button type="button" className="b-icon-btn" onClick={props.onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="b-sheet-body">
          {props.kind === 'points' && <PointsEditor {...props} />}
          {props.kind === 'program' && <ProgramEditor {...props} />}
          {(props.kind === 'from' || props.kind === 'to') && <AirportEditor {...props} />}
          {props.kind === 'cabin' && (
            <div role="radiogroup" aria-label="Cabin" className="b-options">
              {CABINS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={props.value === c.value}
                  data-selected={props.value === c.value}
                  className="b-option"
                  onClick={() => props.onDone(c.value)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}
          {props.kind === 'pax' && <PaxEditor {...props} />}
          {props.kind === 'date' && <DateEditor {...props} />}
        </div>
      </div>
    </>
  )
}

function PointsEditor({ value, onDone, locale }: Common & { value: number | null; onDone: (value: number | null) => void }) {
  const [digits, setDigits] = useState(value ? String(value) : '')
  const amount = digits ? Number(digits) : null
  const press = (key: string) => setDigits((d) => (key === 'del' ? d.slice(0, -1) : (d + key).replace(/^0+/, '').slice(0, 9)))
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onDone(amount && amount > 0 ? amount : null)
      }}
    >
      <input
        className="b-field"
        aria-label="Points"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={amount ? amount.toLocaleString(locale) : ''}
        onChange={(event) => setDigits(event.target.value.replace(/[^\d]/g, '').slice(0, 9))}
      />
      <div className="b-keypad" aria-hidden>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'del'].map((key) => (
          <button key={key} type="button" tabIndex={-1} className="b-key" onClick={() => press(key)}>
            {key === 'del' ? <Delete size={22} style={{ margin: '0 auto' }} /> : key}
          </button>
        ))}
      </div>
      <div className="b-sheet-foot">
        <button type="button" className="b-btn b-btn-ghost" onClick={() => setDigits('')}>Clear</button>
        <button type="submit" className="b-btn b-btn-solid">Done</button>
      </div>
    </form>
  )
}

function ProgramEditor({ value, programs, onDone, onRemove }: Common & { value: string; programs: LabProgram[]; onDone: (id: string) => void; onRemove?: () => void }) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const visible = programs.filter((p) => !q || `${p.name} ${p.short_name}`.toLowerCase().includes(q))
  const groups: Array<{ label: string; items: LabProgram[] }> = [
    { label: 'Card points', items: visible.filter((p) => p.kind === 'bank') },
    { label: 'Airline miles', items: visible.filter((p) => p.kind === 'airline') },
  ]
  return (
    <>
      <input className="b-field" aria-label="Program" placeholder="Search programs" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div role="listbox" aria-label="Programs">
        {groups.map((group) =>
          group.items.length === 0 ? null : (
            <div key={group.label} role="group" aria-label={group.label}>
              <p className="b-group-label" aria-hidden>{group.label}</p>
              {group.items.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="option"
                  aria-selected={p.id === value}
                  className="b-option"
                  onClick={() => onDone(p.id)}
                >
                  <i className="b-dot" style={{ ['--dot' as string]: p.color_hex ?? '#888' }} aria-hidden />
                  <span>
                    {p.name}
                    <small>{p.short_name}</small>
                  </span>
                </button>
              ))}
            </div>
          ),
        )}
      </div>
      {onRemove && (
        <div className="b-sheet-foot">
          <button type="button" className="b-btn b-btn-ghost" onClick={onRemove}>Remove this balance</button>
        </div>
      )}
    </>
  )
}

function AirportEditor({ kind, value, onDone }: Common & { kind: 'from' | 'to'; value: string; onDone: (iata: string) => void }) {
  const [query, setQuery] = useState(value)
  const [active, setActive] = useState(0)
  const results = useMemo(() => matchAirports(query), [query])
  const listId = useId()
  return (
    <>
      <input
        className="b-field"
        aria-label={kind === 'from' ? 'From' : 'To'}
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={results[active] ? `${listId}-${results[active].iata}` : undefined}
        placeholder="City or airport"
        autoComplete="off"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActive((i) => Math.min(i + 1, results.length - 1))
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((i) => Math.max(i - 1, 0))
          } else if (event.key === 'Enter' && results[active]) {
            event.preventDefault()
            onDone(results[active].iata)
          }
        }}
      />
      <ul className="b-options" role="listbox" id={listId} aria-label="Airports">
        {results.map((a, i) => (
          <li key={a.iata} role="presentation">
            <button
              type="button"
              role="option"
              id={`${listId}-${a.iata}`}
              tabIndex={-1}
              aria-selected={i === active}
              className="b-option"
              onMouseEnter={() => setActive(i)}
              onClick={() => onDone(a.iata)}
            >
              <span className="b-code">{a.iata}</span>
              <span>
                {a.city}
                <small>{a.name}</small>
              </span>
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="b-group-label">No airport matches “{query}”</li>}
      </ul>
    </>
  )
}

function PaxEditor({ value, onDone }: Common & { value: number; onDone: (n: number) => void }) {
  const [n, setN] = useState(value)
  return (
    <>
      <div className="b-stepper">
        <button type="button" className="b-icon-btn" style={{ width: 52, height: 52 }} aria-label="Fewer travellers" onClick={() => setN((v) => Math.max(1, v - 1))}>
          <Minus size={20} />
        </button>
        <output aria-label="Travellers" aria-live="polite">{n}</output>
        <button type="button" className="b-icon-btn" style={{ width: 52, height: 52 }} aria-label="More travellers" onClick={() => setN((v) => Math.min(9, v + 1))}>
          <Plus size={20} />
        </button>
      </div>
      <div className="b-sheet-foot">
        <span />
        <button type="button" className="b-btn b-btn-solid" data-autofocus onClick={() => onDone(n)}>Done</button>
      </div>
    </>
  )
}

function DateEditor({ value, min, onDone }: Common & { value: string; min: string; onDone: (iso: string) => void }) {
  const [date, setDate] = useState(value)
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (date) onDone(date)
      }}
    >
      <input className="b-field" type="date" aria-label="Date" min={min} value={date} onChange={(e) => setDate(e.target.value)} />
      <div className="b-sheet-foot">
        <span />
        <button type="submit" className="b-btn b-btn-solid">Done</button>
      </div>
    </form>
  )
}
