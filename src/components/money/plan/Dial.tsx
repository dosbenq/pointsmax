'use client'

import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import { useWords } from '../region'

const lakh = 1_00_000_00
const thousand = 1_000_00
const run = (from: number, to: number, by: number): number[] => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by)

/** Stops a money slider rests on: close together where amounts are small, further apart where they are large. */
export const MONTHLY = [0, ...run(500_00, 5 * thousand, 500_00), ...run(6 * thousand, 30 * thousand, thousand), ...run(35 * thousand, lakh, 5 * thousand), ...run(1.25 * lakh, 5 * lakh, 0.25 * lakh)]
export const AMOUNT = [0, ...run(10 * thousand, lakh, 10 * thousand), ...run(1.5 * lakh, 10 * lakh, 0.5 * lakh), ...run(12 * lakh, 50 * lakh, 2 * lakh), ...run(55 * lakh, 200 * lakh, 5 * lakh)]
export const YEARLY = [500_00, ...run(5 * thousand, 1.5 * lakh, 5 * thousand)]

/** Rs 1 crore a month: past this a typed amount is a slip of the finger. */
export const MOST_MONTHLY = 100 * lakh

/** The same in dollars. */
const usd = (from: number, to: number, by: number): number[] => run(from * 100, to * 100, by * 100)
export const US_MONTHLY = [0, ...usd(25, 500, 25), ...usd(550, 2000, 50), ...usd(2100, 5000, 100), ...usd(5250, 10_000, 250), ...usd(10_500, 20_000, 500)]
export const US_AMOUNT = [0, ...usd(500, 5000, 500), ...usd(6000, 50_000, 1000), ...usd(55_000, 200_000, 5000), ...usd(210_000, 1_000_000, 10_000), ...usd(1_050_000, 3_000_000, 50_000)]
/** $50,000 a month. */
export const US_MOST_MONTHLY = 50_000_00

type Common = { label: string; value: number; onChange(v: number): void; hint?: ReactNode }
type Props = Common & ({ kind: 'money'; stops: number[]; most?: number; /** Anything under this waits for more digits, and is dropped if none come. */ least?: number } | { kind: 'percent' | 'years'; min: number; max: number; step: number })

const nearest = (stops: number[], v: number): number => stops.reduce((best, s, i) => (Math.abs(s - v) < Math.abs(stops[best] - v) ? i : best), 0)

/** One figure to set: type it exactly, or slide it. */
export function Dial(props: Props) {
  const { label, value, onChange, hint, kind } = props
  const write = useWords()
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const shown = kind === 'money' ? Math.round(value / 100).toLocaleString(write.locale) : kind === 'percent' ? String(Number((value * 100).toFixed(2))) : String(value)
  const range = kind === 'money' ? { min: 0, max: props.stops.length - 1, step: 1, at: nearest(props.stops, value) } : kind === 'percent' ? { min: props.min * 100, max: props.max * 100, step: props.step * 100, at: value * 100 } : { min: props.min, max: props.max, step: props.step, at: value }
  const type = (text: string) => {
    const n = Number(text.replace(/[^\d.]/g, ''))
    if (!Number.isFinite(n)) return
    if (kind === 'money') {
      const paise = Math.min(Math.round(n) * 100, props.most ?? 10_000 * lakh)
      // An emptied box is on its way to a new figure, not a nought.
      if (!/\d/.test(text) || paise < (props.least ?? 0)) return setDraft(text.replace(/\D/g, ''))
      onChange(paise)
      setDraft(null)
    } else {
      setDraft(text.replace(/[^\d.]/g, ''))
      const v = kind === 'percent' ? n / 100 : Math.round(n)
      if (v >= props.min && v <= props.max) onChange(v)
    }
  }
  const fill = ((Math.min(range.max, Math.max(range.min, range.at)) - range.min) / (range.max - range.min || 1)) * 100
  const unit = kind === 'money' ? write.sign : kind === 'percent' ? '%' : null
  return (
    <div className="mk-dial">
      <div className="mk-dial__top">
        <label htmlFor={id}>{label}</label>
        <span className="mk-dial__value" data-kind={kind}>
          {kind === 'money' ? <span aria-hidden>{unit}</span> : null}
          <input id={id} inputMode={kind === 'percent' ? 'decimal' : 'numeric'} autoComplete="off" value={draft ?? shown} style={{ width: `${Math.max(2, (draft ?? shown).length) + 0.6}ch` }} onChange={(e) => type(e.target.value)} onBlur={() => { if (draft && kind !== 'money') { const n = Number(draft); onChange(Math.min(props.max, Math.max(props.min, kind === 'percent' ? n / 100 : Math.round(n)))) } setDraft(null) }} />
          {kind === 'percent' ? <span aria-hidden>%</span> : null}
        </span>
      </div>
      <input
        type="range" className="mk-range" aria-label={label} min={range.min} max={range.max} step={range.step} value={range.at}
        aria-valuetext={kind === 'money' ? `${write.sign}${write.sign === '$' ? '' : ' '}${shown}` : kind === 'percent' ? `${shown}%` : shown}
        style={{ '--fill': `${fill}%` } as CSSProperties}
        onChange={(e) => { setDraft(null); const n = Number(e.target.value); onChange(kind === 'money' ? props.stops[n] : kind === 'percent' ? Math.round(n * 100) / 10_000 : n) }}
      />
      {hint ? <p className="mk-dial__hint">{hint}</p> : null}
    </div>
  )
}
