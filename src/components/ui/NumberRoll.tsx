import type { CSSProperties } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'
import { cn } from '../guide/cn'
import { FlipBoard } from '../guide/art/board/FlipTile'
import './number-roll.css'

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

export interface NumberRollProps {
  value: number
  /** Text shown in place of the number (for "∞" or "—"); no roll. */
  text?: string
  /** Reserve room for this many characters (digits and commas), so a growing number never shifts what follows. */
  minChars?: number
  /** Where the number sits inside reserved room. */
  align?: 'start' | 'end'
  /** Read by screen readers with the number ("60,000 miles"). Not shown. */
  srSuffix?: string
  /** "roll" (default): digits roll on drums. "flip": the art library's split-flap tiles (a departures board). */
  skin?: 'roll' | 'flip'
  /** Tile size in px and tone, for the flip skin. */
  flip?: { size?: number; tone?: 'paper' | 'night'; length?: number }
  className?: string
  style?: CSSProperties
}

/**
 * A number whose digits roll to their new values, departures-board style,
 * in Indian grouping. Each digit is a strip of 0-9 moved by transform, so
 * the change costs no layout; figures are tabular, so the width changes only
 * when the number of digits does (reserve it with minChars). Works on the
 * server (rendered in place, no JavaScript needed) and is instant under
 * reduced motion. Screen readers get the plain number once; announce changes
 * with <LiveRegion> (live-region.tsx), not here, so typing is not read out
 * digit by digit.
 */
export function NumberRoll({ value, text, minChars, align = 'start', srSuffix, skin = 'roll', flip, className, style }: NumberRollProps) {
  const shown = text ?? formatNumber(value)
  if (skin === 'flip') {
    return <FlipBoard text={shown} length={flip?.length ?? minChars} size={flip?.size} tone={flip?.tone} label={`${shown}${srSuffix ? ` ${srSuffix}` : ''}`} className={className} />
  }
  const chars = [...shown]
  const columns = chars.map((ch, i) => ({ ch, fromRight: chars.length - 1 - i }))
  return (
    <span
      className={cn('pm-roll', className)}
      data-align={align}
      style={{ ...style, ...(minChars ? { '--chars': minChars } : null) } as CSSProperties}
    >
      <span className="pm-sr">{shown}{srSuffix ? ` ${srSuffix}` : ''}</span>
      <span aria-hidden className="pm-roll__digits">
        {columns.map(({ ch, fromRight }) => {
          const d = DIGITS.indexOf(ch)
          // Keyed from the right, so the units column stays put as the number grows.
          if (d === -1 || text) return <span key={`s${fromRight}`} className="pm-roll__sep">{ch}</span>
          return (
            <span key={`d${fromRight}`} className="pm-roll__col" style={{ '--d': d, '--i': fromRight } as CSSProperties}>
              <span className="pm-roll__strip">
                {DIGITS.map((n) => <span key={n}>{n}</span>)}
              </span>
              {/* Sizes the column: one digit tall, one tabular digit wide. */}
              <span className="pm-roll__sizer">0</span>
            </span>
          )
        })}
      </span>
    </span>
  )
}
