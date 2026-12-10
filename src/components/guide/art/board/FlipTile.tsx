'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import './board.css'

export type BoardTone = 'night' | 'paper'

export interface FlipTileProps {
  /** One character (digit, letter, comma, space). Longer strings are cut to the first character. */
  value: string
  /** Font size in px; the tile is about 0.74em by 1.22em. Default 40. */
  size?: number
  /** Night (paper on dark tile) or paper (ink on cream tile). Default 'night'. */
  tone?: BoardTone
  /** Flip time in ms (both halves). Default 360. */
  duration?: number
  /** Wait before flipping, ms (use for a stagger across a row). Default 0. */
  delay?: number
  /** Show the flap frozen part-way, 0 to 1, from `from` to `value` (static art, screenshots). */
  freeze?: number
  /** Value the frozen or first flip starts from. Default: the previous value. */
  from?: string
  /** Wider tile for letters and labels. Default false (digit width). */
  wide?: boolean
  className?: string
  style?: CSSProperties
}

const ch = (v: string) => (v ?? ' ').slice(0, 1) || ' '

/**
 * One split-flap tile. When `value` changes, the top half of the old character falls away and the
 * bottom half of the new one drops into place: two rotateX animations, nothing else. Presentational:
 * it carries no accessible text, so put the real number in a visually hidden element or aria-label
 * on the row (FlipBoard does this). Reduced motion: the character changes at once.
 */
export function FlipTile({ value, size = 40, tone = 'night', duration = 360, delay = 0, freeze, from, wide = false, className, style }: FlipTileProps) {
  const next = ch(value)
  const [shown, setShown] = useState({ cur: next, prev: ch(from ?? value), key: 0 })
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setShown((s) => (s.cur === next ? s : { cur: next, prev: s.cur, key: s.key + 1 }))
  }, [next])

  const frozen = freeze !== undefined
  const prev = frozen ? ch(from ?? ' ') : shown.prev
  const cur = frozen ? next : shown.cur
  const flipping = frozen || (shown.key > 0 && prev !== cur)
  const vars = {
    fontSize: size,
    '--pma-flip': `${duration}ms`,
    '--pma-flip-delay': frozen ? `${-(freeze ?? 0) * duration}ms` : `${delay}ms`,
    ...style,
  } as CSSProperties
  return (
    <span aria-hidden className={['pma-flip', className].filter(Boolean).join(' ')} data-tone={tone} data-wide={wide ? '' : undefined} data-sep={/[,.:]/.test(cur) ? '' : undefined} data-frozen={frozen ? '' : undefined} style={vars}>
      <span className="pma-flip__half pma-flip__top">
        <span className="pma-flip__glyph">{cur}</span>
      </span>
      <span className="pma-flip__half pma-flip__bottom">
        <span className="pma-flip__glyph">{cur}</span>
      </span>
      {flipping ? (
        <span key={shown.key} className="pma-flip__flaps">
          <span className="pma-flip__half pma-flip__bottom">
            <span className="pma-flip__glyph">{prev}</span>
          </span>
          <span className="pma-flip__half pma-flip__top pma-flip__fall">
            <span className="pma-flip__glyph">{prev}</span>
          </span>
          <span className="pma-flip__half pma-flip__bottom pma-flip__land">
            <span className="pma-flip__glyph">{cur}</span>
          </span>
        </span>
      ) : null}
      <span className="pma-flip__hinge" />
    </span>
  )
}

export interface FlipBoardProps {
  /** The text to show: digits, letters, commas, spaces. Padded on the left to `length`. */
  text: string
  /** Number of tiles. Default: text length. */
  length?: number
  size?: number
  tone?: BoardTone
  /** Delay between tiles, ms, right to left like a real board. Default 45. */
  stagger?: number
  /** Accessible text for the whole row. Default: `text`. */
  label?: string
  /** Wide tiles (for words). Default: true when the text has letters. */
  wide?: boolean
  className?: string
}

/** A row of FlipTiles that reads as one value to screen readers (role="img" with a label). */
export function FlipBoard({ text, length, size = 40, tone = 'night', stagger = 45, label, wide, className }: FlipBoardProps) {
  const n = Math.max(length ?? 0, text.length)
  const chars = text.padStart(n, ' ').split('')
  const isWide = wide ?? /[a-z]/i.test(text)
  return (
    <span role="img" aria-label={label ?? text.trim()} className={['pma-flipboard', className].filter(Boolean).join(' ')}>
      {chars.map((c, i) => (
        <FlipTile key={i} value={c} size={size} tone={tone} wide={isWide || /[a-z]/i.test(c)} delay={(n - 1 - i) * stagger} />
      ))}
    </span>
  )
}
