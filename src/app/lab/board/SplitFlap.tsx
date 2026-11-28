'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { DRUM, drumPath, fitText } from './flap'

const TICK_MS = 62
const COLUMN_STAGGER_TICKS = 0.6

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

type Props = {
  /** Text to settle on (fitted to `width` cells). */
  text: string
  width: number
  align?: 'left' | 'right'
  /** Ticks to wait before this text starts turning (row stagger). */
  delayTicks?: number
  /** Keep every flap turning (loading). */
  spin?: boolean
  size?: 'lg' | 'md' | 'sm'
  tone?: 'ink' | 'yellow' | 'dim' | 'good' | 'bad' | 'busy'
  /** Accessible text; the flaps themselves are hidden from screen readers. */
  label?: string
  className?: string
}

/**
 * A row of split-flap cells. When `text` changes each cell turns forwards
 * through the drum to its new character, one flap per tick, staggered by
 * column. With reduced motion the cells snap straight to the text.
 */
export function SplitFlap({ text, width, align = 'left', delayTicks = 0, spin = false, size = 'md', tone = 'ink', label, className }: Props) {
  const target = useMemo(() => fitText(text, width, align), [text, width, align])
  // Each frame remembers the characters before it, so a cell knows it is turning.
  const [frame, setFrame] = useState(() => {
    const blank = Array.from({ length: width }, () => ' ')
    return { chars: blank, prev: blank, tick: 0 }
  })
  const current = useRef(frame.chars)
  useEffect(() => {
    current.current = frame.chars
  }, [frame.chars])

  useEffect(() => {
    const show = (next: string[]) => setFrame((f) => ({ chars: next, prev: f.chars, tick: f.tick + 1 }))

    if (prefersReducedMotion()) {
      const timer = window.setTimeout(() => setFrame((f) => ({ chars: target.split(''), prev: target.split(''), tick: f.tick + 1 })), 0)
      return () => window.clearTimeout(timer)
    }

    if (spin) {
      const timer = window.setInterval(() => {
        show(Array.from({ length: width }, () => DRUM[1 + Math.floor(Math.random() * (DRUM.length - 1))]))
      }, TICK_MS * 1.4)
      return () => window.clearInterval(timer)
    }

    const from = current.current
    const paths = target.split('').map((char, i) => drumPath(from[i] ?? ' ', char, 6 + (i % 5)))
    const starts = paths.map((_, i) => Math.round(delayTicks + i * COLUMN_STAGGER_TICKS))
    const total = Math.max(0, ...paths.map((p, i) => starts[i] + p.length))
    if (total === 0) return

    let t = 0
    const timer = window.setInterval(() => {
      t += 1
      show(
        paths.map((path, i) => {
          const step = t - starts[i]
          if (step <= 0 || path.length === 0) return from[i] ?? ' '
          return path[Math.min(step, path.length) - 1]
        }),
      )
      if (t >= total) window.clearInterval(timer)
    }, TICK_MS)
    return () => window.clearInterval(timer)
  }, [target, width, delayTicks, spin])

  const { chars, prev, tick } = frame

  return (
    <span className={`bf-row bf-${size} bf-tone-${tone} ${className ?? ''}`}>
      {label && <span className="bf-sr">{label}</span>}
      {chars.map((char, i) => {
        const from = prev[i] ?? ' '
        const turning = from !== char
        return (
          <span className="bf-cell" key={i} aria-hidden>
            <span className="bf-half bf-top"><span className="bf-glyph">{char}</span></span>
            <span className="bf-half bf-bottom"><span className="bf-glyph">{turning ? from : char}</span></span>
            {turning && (
              <>
                <span className="bf-half bf-top bf-flip-top" key={`t${tick}`}><span className="bf-glyph">{from}</span></span>
                <span className="bf-half bf-bottom bf-flip-bottom" key={`b${tick}`}><span className="bf-glyph">{char}</span></span>
              </>
            )}
          </span>
        )
      })}
    </span>
  )
}
