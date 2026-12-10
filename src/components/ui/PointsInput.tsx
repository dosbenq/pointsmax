'use client'

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { formatLakh, formatNumber } from '@/lib/guide/calc/format'
import { cn } from '../guide/cn'
import './charts.css'
import './points-input.css'

export const DEFAULT_PRESETS = [25_000, 50_000, 1_00_000, 2_00_000, 5_00_000]

export interface PointsInputProps {
  value: number
  onChange: (value: number) => void
  /** The card's points name ("EDGE Miles"), shown as the unit. */
  unit: string
  label?: string
  min?: number
  max?: number
  /** Quick amounts; [] for none. */
  presets?: number[]
  /** Show the slider (log scale) under the number. */
  slider?: boolean
  /** Show − and + buttons. */
  stepper?: boolean
  /** "Example balance": says the default is an example, until the reader changes it. */
  hint?: string
  size?: 'hero' | 'md' | 'sm'
  className?: string
}

/** A step that suits the size of the number: 1,000 under 50,000, 5,000 under 2 lakh, 10,000 up to 10 lakh, then 1 lakh. */
export function stepFor(n: number): number {
  if (n < 50_000) return 1_000
  if (n < 2_00_000) return 5_000
  if (n < 10_00_000) return 10_000
  return 1_00_000
}

function digitsOnly(text: string): string {
  return text.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '')
}

// Slider: a log scale, so the low range (where most balances are) gets most of the travel.
const SLIDER_STEPS = 1000
function toSlider(v: number, min: number, max: number): number {
  const lo = Math.log10(Math.max(1, min) + 1)
  const hi = Math.log10(max + 1)
  return Math.round(((Math.log10(Math.max(min, v) + 1) - lo) / (hi - lo)) * SLIDER_STEPS)
}
function fromSlider(s: number, min: number, max: number): number {
  const lo = Math.log10(Math.max(1, min) + 1)
  const hi = Math.log10(max + 1)
  const raw = 10 ** (lo + (s / SLIDER_STEPS) * (hi - lo)) - 1
  const step = stepFor(raw)
  return Math.min(max, Math.max(min, Math.round(raw / step) * step))
}

/**
 * The big number: a typed field with Indian grouping as you type (the caret
 * stays after the same digit), presets, a stepper and a log-scale slider.
 * Arrow keys step by a size-aware amount (Shift for ten times), Home/End go
 * to the limits. The field is a plain text input with inputmode="numeric",
 * so it works before hydration and on every phone keyboard.
 */
export function PointsInput({
  value,
  onChange,
  unit,
  label = 'Points',
  min = 0,
  max = 1_00_00_000,
  presets = DEFAULT_PRESETS,
  slider = true,
  stepper = true,
  hint,
  size = 'hero',
  className,
}: PointsInputProps) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  // What the reader is typing; null when not editing (the field then shows the value).
  const [draft, setDraft] = useState<string | null>(null)
  const text = draft !== null && Number(digitsOnly(draft) || 0) === value ? draft : formatNumber(value)
  const setText = setDraft
  const caret = useRef<number | null>(null)
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.floor(n)))

  // Put the caret back after the same number of digits once regrouped.
  useEffect(() => {
    const el = input.current
    if (caret.current === null || !el) return
    let seen = 0
    let pos = 0
    while (pos < text.length && seen < caret.current) {
      if (/\d/.test(text[pos])) seen++
      pos++
    }
    el.setSelectionRange(pos, pos)
    caret.current = null
  }, [text])

  const commit = (n: number) => {
    const v = clamp(n)
    setText(formatNumber(v))
    onChange(v)
  }

  const onType = (raw: string, selectionStart: number | null) => {
    const digits = digitsOnly(raw)
    caret.current = selectionStart === null ? null : digitsOnly(raw.slice(0, selectionStart)).length
    if (digits === '') {
      setText('')
      onChange(min)
      return
    }
    const n = Math.min(max, Number(digits))
    setText(formatNumber(n))
    onChange(clamp(n))
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const step = stepFor(value) * (e.shiftKey ? 10 : 1)
    if (e.key === 'ArrowUp') commit(value + step)
    else if (e.key === 'ArrowDown') commit(value - step)
    else if (e.key === 'PageUp') commit(value + step * 10)
    else if (e.key === 'PageDown') commit(value - step * 10)
    else return
    e.preventDefault()
  }

  const sliderValue = toSlider(value, min, max)
  return (
    <div className={cn('pm-points', className)} data-size={size}>
      <label htmlFor={id} className="pm-label">{label}</label>
      <div className="pm-points__row">
        <div className="pm-points__field pm-field">
          <input
            ref={input}
            id={id}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="done"
            spellCheck={false}
            value={text}
            aria-describedby={hint ? `${id}-hint` : undefined}
            onChange={(e) => onType(e.target.value, e.target.selectionStart)}
            onBlur={() => setDraft(null)}
            onKeyDown={onKey}
            onFocus={(e) => e.target.select()}
            className="pm-points__input"
            style={{ '--chars': Math.max(5, text.length) } as CSSProperties}
          />
          <span className="pm-points__unit">{unit}</span>
        </div>
        {stepper ? (
          <div className="pm-points__stepper">
            <button type="button" aria-label={`${formatNumber(stepFor(value))} fewer`} disabled={value <= min} onClick={() => commit(value - stepFor(value - 1))}>−</button>
            <button type="button" aria-label={`${formatNumber(stepFor(value))} more`} disabled={value >= max} onClick={() => commit(value + stepFor(value))}>+</button>
          </div>
        ) : null}
      </div>
      {hint ? <p id={`${id}-hint`} className="pm-points__hint">{hint}</p> : null}
      {slider ? (
        <input
          type="range"
          className="pm-points__slider"
          aria-label={`${label}, slider`}
          aria-valuetext={`${formatNumber(value)} ${unit}`}
          min={0}
          max={SLIDER_STEPS}
          value={sliderValue}
          onChange={(e) => commit(fromSlider(Number(e.target.value), min, max))}
          style={{ '--fill': sliderValue / SLIDER_STEPS } as CSSProperties}
        />
      ) : null}
      {presets.length ? (
        <div className="pm-points__presets" role="group" aria-label="Quick amounts">
          {presets.map((p) => (
            <button key={p} type="button" className="pm-chip" aria-pressed={value === p} onClick={() => commit(p)}>
              {formatLakh(p)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
