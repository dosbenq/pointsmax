'use client'

import { forwardRef, useState, type ChangeEvent } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'

const show = (n: number | null) => (n === null ? '' : formatNumber(n))

/**
 * A points field: digits only, grouped the Indian way as you type
 * ("1,00,000"), empty means "not entered". Follows `value` when it changes
 * from outside (the example, another tab).
 */
export const PointsField = forwardRef<HTMLInputElement, {
  id: string
  value: number | null
  onChange: (n: number | null) => void
  placeholder?: string
  className?: string
  'aria-describedby'?: string
}>(function PointsField({ id, value, onChange, placeholder, className, ...rest }, ref) {
  const [text, setText] = useState(show(value))
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    // Changed from outside: show the new value.
    setSeen(value)
    setText(show(value))
  }
  const handle = (e: ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 10)
    const n = digits ? Number(digits) : null
    setText(show(n))
    setSeen(n)
    onChange(n)
  }
  return (
    <input
      ref={ref}
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      enterKeyHint="done"
      spellCheck={false}
      value={text}
      placeholder={placeholder}
      onChange={handle}
      className={['pm-input pm-input--num', className].filter(Boolean).join(' ')}
      aria-describedby={rest['aria-describedby']}
    />
  )
})
