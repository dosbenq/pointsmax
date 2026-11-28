'use client'

import { useId, useMemo, useState } from 'react'
import allAirports from '@/lib/airports.json'

export type Airport = { iata: string; name: string; city: string }

const AIRPORTS = allAirports as Airport[]

export function findAirport(code: string): Airport | undefined {
  const upper = code.trim().toUpperCase()
  return AIRPORTS.find((a) => a.iata === upper)
}

export function searchAirports(query: string, limit = 6): Airport[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const scored = AIRPORTS.map((a) => {
    const iata = a.iata.toLowerCase()
    const city = a.city.toLowerCase()
    const name = a.name.toLowerCase()
    let score = 0
    if (iata === q) score = 100
    else if (iata.startsWith(q)) score = 80
    else if (city.startsWith(q)) score = 60
    else if (city.includes(q)) score = 40
    else if (name.includes(q)) score = 30
    return { a, score }
  })
  return scored
    .filter((s) => s.score > 0)
    .sort((x, y) => y.score - x.score || x.a.city.localeCompare(y.a.city))
    .slice(0, limit)
    .map((s) => s.a)
}

type Props = {
  label: 'From' | 'To'
  value: string
  onPick: (iata: string) => void
  autoFocus?: boolean
  placeholder?: string
  exclude?: string
}

/** A large type-ahead for one airport: label "From"/"To", listbox of matches, Enter picks. */
export function AirportField({ label, value, onPick, autoFocus, placeholder = 'City or airport code', exclude }: Props) {
  const id = useId()
  const listId = `${id}-list`
  const [query, setQuery] = useState(value)
  const [previousValue, setPreviousValue] = useState(value)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  // Follow changes made elsewhere (an edit chip, a preview scenario).
  if (value !== previousValue) {
    setPreviousValue(value)
    setQuery(value)
  }

  const results = useMemo(() => searchAirports(query).filter((a) => a.iata !== exclude), [query, exclude])
  const picked = findAirport(value)
  const showList = open && results.length > 0 && !(picked && query.trim().toUpperCase() === picked.iata)

  function pick(airport: Airport) {
    setQuery(airport.iata)
    setOpen(false)
    onPick(airport.iata)
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(results.length - 1, i + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (event.key === 'Enter') {
      const choice = results[active] ?? results[0]
      if (choice && showList) {
        event.preventDefault()
        pick(choice)
      }
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        className="big-input"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${id}-opt-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
          setActive(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <p className="picked" aria-live="polite">
        {picked ? `${picked.city} · ${picked.name}` : ' '}
      </p>
      {showList && (
        <ul id={listId} role="listbox" aria-label="Airport suggestions" className="listbox">
          {results.map((airport, index) => (
            <li
              key={airport.iata}
              id={`${id}-opt-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => {
                event.preventDefault()
                pick(airport)
              }}
              onMouseEnter={() => setActive(index)}
            >
              <span className="code">{airport.iata}</span>
              <span>
                <span className="block">{airport.city}</span>
                <span className="sub">{airport.name}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
