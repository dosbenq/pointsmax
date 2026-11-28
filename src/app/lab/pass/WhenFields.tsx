'use client'

import { useId } from 'react'
import { Minus, Plus } from 'lucide-react'
import type { Cabin } from '../_kit/types'
import { CABINS } from './format'

type Props = {
  date: string
  minDate: string
  cabin: Cabin
  passengers: number
  onChange: (patch: { date?: string; cabin?: Cabin; passengers?: number }) => void
  autoFocus?: boolean
}

/** Date, cabin (four tiles, arrow keys move) and travellers. */
export function WhenFields({ date, minDate, cabin, passengers, onChange, autoFocus }: Props) {
  const dateId = useId()
  const cabinIndex = CABINS.findIndex((c) => c.value === cabin)

  function onCabinKey(event: React.KeyboardEvent) {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (!delta) return
    event.preventDefault()
    const next = CABINS[(cabinIndex + delta + CABINS.length) % CABINS.length]
    onChange({ cabin: next.value })
    const group = event.currentTarget as HTMLElement
    requestAnimationFrame(() => group.querySelector<HTMLElement>(`[data-cabin="${next.value}"]`)?.focus())
  }

  return (
    <div className="when-grid">
      <div className="row-2">
        <div>
          <label htmlFor={dateId} className="field-label">
            Date
          </label>
          <input
            id={dateId}
            type="date"
            className="date-input"
            min={minDate}
            value={date}
            autoFocus={autoFocus}
            onChange={(event) => onChange({ date: event.target.value })}
          />
        </div>
        <div role="group" aria-label="Travellers">
          <span className="field-label" aria-hidden>
            Travellers
          </span>
          <div className="stepper">
            <button type="button" aria-label="Fewer travellers" disabled={passengers <= 1} onClick={() => onChange({ passengers: passengers - 1 })}>
              <Minus className="h-4 w-4" />
            </button>
            <output aria-live="polite" aria-label="Travellers">
              {passengers}
            </output>
            <button type="button" aria-label="More travellers" disabled={passengers >= 9} onClick={() => onChange({ passengers: passengers + 1 })}>
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div>
        <span className="field-label" id={`${dateId}-cabin`}>
          Cabin
        </span>
        <div className="cabins" role="radiogroup" aria-labelledby={`${dateId}-cabin`} onKeyDown={onCabinKey}>
          {CABINS.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              data-cabin={c.value}
              aria-checked={c.value === cabin}
              tabIndex={c.value === cabin ? 0 : -1}
              className="cabin"
              onClick={() => onChange({ cabin: c.value })}
            >
              <span className="letter" aria-hidden>
                {c.code}
              </span>
              <span className="name">{c.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
