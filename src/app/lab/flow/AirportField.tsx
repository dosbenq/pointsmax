'use client'

import { useId, useMemo, useState } from 'react'
import allAirports from '@/lib/airports.json'

type Airport = { iata: string; name: string; city: string }
const AIRPORTS = allAirports as Airport[]

function search(query: string): Airport[] {
  const q = query.trim().toLowerCase()
  if (!q) return AIRPORTS.slice(0, 8)
  const scored = AIRPORTS.map((a) => {
    const code = a.iata.toLowerCase()
    let score = 0
    if (code === q) score = 100
    else if (code.startsWith(q)) score = 60
    else if (a.city.toLowerCase().startsWith(q)) score = 40
    else if (a.city.toLowerCase().includes(q)) score = 25
    else if (a.name.toLowerCase().includes(q)) score = 15
    return { a, score }
  })
  return scored
    .filter((s) => s.score > 0)
    .sort((x, y) => y.score - x.score || x.a.city.localeCompare(y.a.city))
    .slice(0, 8)
    .map((s) => s.a)
}

export function airportByCode(code: string): Airport | undefined {
  return AIRPORTS.find((a) => a.iata === code)
}

/** Big IATA-code combobox ("From" / "To"). */
export function AirportField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (code: string) => void; placeholder: string }) {
  const id = useId()
  const listId = `${id}-list`
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const matches = useMemo(() => search(query), [query])
  const selected = airportByCode(value)

  function choose(airport: Airport) {
    onChange(airport.iata)
    setQuery('')
    setOpen(false)
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(i + 1, matches.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter') {
      if (open && matches[active]) {
        event.preventDefault()
        choose(matches[active])
      }
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="f-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="f-airport-input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[active] ? `${listId}-${matches[active].iata}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={selected ? selected.iata : placeholder}
        value={open ? query : selected?.iata ?? ''}
        onFocus={() => {
          setQuery('')
          setActive(0)
          setOpen(true)
        }}
        onBlur={() => {
          const exact = airportByCode(query.trim().toUpperCase())
          if (exact) onChange(exact.iata)
          setOpen(false)
        }}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
          setOpen(true)
        }}
        onKeyDown={onKeyDown}
      />
      <span className="f-airport-city">{selected ? `${selected.city} · ${selected.name}` : 'City or airport'}</span>
      {open && matches.length > 0 && (
        <ul id={listId} role="listbox" className="f-listbox" aria-label={`${label} airports`}>
          {matches.map((airport, index) => (
            <li
              key={airport.iata}
              id={`${listId}-${airport.iata}`}
              role="option"
              aria-selected={index === active}
              className="f-option"
              onMouseDown={(event) => {
                event.preventDefault()
                choose(airport)
              }}
              onMouseEnter={() => setActive(index)}
            >
              <span className="f-option-code">{airport.iata}</span>
              <span>{airport.city}</span>
              <span className="f-option-sub">{airport.name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
