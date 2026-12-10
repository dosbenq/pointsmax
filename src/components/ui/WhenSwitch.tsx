'use client'

import { useId, type CSSProperties } from 'react'
import { daysBetween, daysText, formatDate } from '@/lib/guide/calc/format'
import type { When } from '@/lib/guide/calc'
import { cn } from '../guide/cn'
import { useHydrated } from '@/lib/hooks/use-hydrated'
import './when-switch.css'

export interface WhenSwitchProps {
  /** Announced change dates (calc.changeDates(data, cards)). Nothing renders when there are none. */
  dates: string[]
  value: When
  onChange: (when: When) => void
  /** Group label for screen readers. */
  label?: string
  /** Show "in 22 days" under each date (computed after hydration, from the reader's clock). */
  countdown?: boolean
  className?: string
}

/**
 * Today / from <date>: a segmented control over the announced changes, made
 * of native radio buttons (arrow keys move between options, works before
 * hydration as a plain form control). The thumb slides by transform.
 */
export function WhenSwitch({ dates, value, onChange, label = 'Rates', countdown = true, className }: WhenSwitchProps) {
  const name = useId()
  const hydrated = useHydrated()
  if (dates.length === 0) return null
  const options: When[] = ['today', ...dates]
  const index = Math.max(0, options.indexOf(value))
  const today = hydrated ? new Date().toISOString().slice(0, 10) : null
  return (
    <fieldset className={cn('pm-when', className)} style={{ '--n': options.length, '--i': index } as CSSProperties}>
      <legend className="pm-sr">{label}</legend>
      <span aria-hidden className="pm-when__thumb" />
      {options.map((o) => {
        const id = `${name}-${o}`
        const days = o !== 'today' && today ? daysBetween(today, o) : null
        return (
          <label key={o} htmlFor={id} className="pm-when__option">
            <input id={id} type="radio" name={name} value={o} checked={value === o} onChange={() => onChange(o)} className="pm-when__input" />
            <span className="pm-when__text">{o === 'today' ? 'Today' : `From ${formatDate(o)}`}</span>
            {countdown && o !== 'today' ? (
              // Reserved line, filled after hydration: no shift.
              <span className="pm-when__sub">{days !== null && days > 0 ? daysText(days) : days !== null ? 'in effect' : ' '}</span>
            ) : null}
          </label>
        )
      })}
    </fieldset>
  )
}
