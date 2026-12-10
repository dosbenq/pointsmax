'use client'

import { useId, type CSSProperties, type ReactNode } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'
import { cn } from '../guide/cn'
import './sentence.css'

/**
 * A sentence as the form: "I have [1,00,000] [EDGE Miles] on my [Axis Atlas]
 * and want to see where they go [today]." Each bracket is a real control
 * styled as a word (accent, dotted underline, chevron). The form opens
 * already answered (defaults are real), reads as prose to everyone, and each
 * control has its own label for screen readers.
 */
export function SentenceForm({ children, className, label }: { children: ReactNode; className?: string; label: string }) {
  return (
    <form className={cn('pm-sentence', className)} aria-label={label} onSubmit={(e) => e.preventDefault()}>
      <p>{children}</p>
    </form>
  )
}

export interface InlineOption {
  value: string
  label: string
  /** Optional group heading ("HDFC Bank"). Options with the same group sit together. */
  group?: string
}

/**
 * One word of the sentence as a choice. A native <select> underneath: the
 * phone's own picker (a bottom sheet on iOS and Android), full keyboard and
 * screen reader support, and it works before hydration. Its width follows
 * the chosen label, so the sentence reflows like text.
 */
export function InlineSelect({ label, value, options, onChange, className }: { label: string; value: string; options: InlineOption[]; onChange: (value: string) => void; className?: string }) {
  const id = useId()
  const shown = options.find((o) => o.value === value)?.label ?? value
  const groups = [...new Set(options.map((o) => o.group ?? ''))]
  return (
    <span className={cn('pm-inline', className)}>
      <label htmlFor={id} className="pm-sr">{label}</label>
      {/* The visible word sizes the control; the select sits over it. */}
      <span aria-hidden className="pm-inline__word">{shown}</span>
      <select id={id} className="pm-inline__select" value={value} onChange={(e) => onChange(e.target.value)}>
        {groups.map((g) => {
          const opts = options.filter((o) => (o.group ?? '') === g).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
          return g ? <optgroup key={g} label={g}>{opts}</optgroup> : opts
        })}
      </select>
      <svg aria-hidden className="pm-inline__chevron" viewBox="0 0 12 12"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  )
}

/** One word of the sentence as a number (points), with Indian grouping. */
export function InlineNumber({ label, value, onChange, max = 1_00_00_000, className }: { label: string; value: number; onChange: (value: number) => void; max?: number; className?: string }) {
  const id = useId()
  const text = formatNumber(value)
  return (
    <span className={cn('pm-inline pm-inline--number', className)} style={{ '--chars': text.length } as CSSProperties}>
      <label htmlFor={id} className="pm-sr">{label}</label>
      <input
        id={id}
        className="pm-inline__input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^\d]/g, '')
          onChange(Math.min(max, Number(digits || 0)))
        }}
      />
    </span>
  )
}
