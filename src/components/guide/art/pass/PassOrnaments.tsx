import type { CSSProperties } from 'react'
import './pass.css'

/** FNV-1a then xorshift: a small deterministic stream from a string. */
function stream(seed: string) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    return (h >>> 0) / 4294967296
  }
}

/** Bar widths (1 to 4 units) and gaps for a string; the same string always gives the same strip. */
export function barcodeBars(value: string, count = 46): { x: number; w: number }[] {
  const r = stream(value || 'pointsmax')
  const bars: { x: number; w: number }[] = []
  let x = 0
  for (let i = 0; i < count; i++) {
    const w = 1 + Math.floor(r() * 3.2)
    bars.push({ x, w })
    x += w + 1 + Math.floor(r() * 2.4)
  }
  return bars
}

export interface BarcodeProps {
  /** Any string (a route, a card and programme pair). Same value, same strip. */
  value: string
  /** Size in px. Default 160 x 34. */
  width?: number
  height?: number
  /** Vertical strip (for a stub). Default false. */
  vertical?: boolean
  className?: string
  style?: CSSProperties
}

/**
 * A decorative barcode-like strip, deterministic from a string. Not a scannable code (no
 * symbology, no quiet zones, no check digits) and always aria-hidden. Uses currentColor.
 */
export function Barcode({ value, width = 160, height = 34, vertical = false, className, style }: BarcodeProps) {
  const bars = barcodeBars(value)
  const total = bars[bars.length - 1].x + bars[bars.length - 1].w
  const d = bars.map((b) => `M${b.x} 0h${b.w}v10h${-b.w}Z`).join('')
  return (
    <svg
      className={['pma-barcode', className].filter(Boolean).join(' ')}
      width={vertical ? height : width}
      height={vertical ? width : height}
      viewBox={vertical ? `0 0 10 ${total}` : `0 0 ${total} 10`}
      preserveAspectRatio="none"
      aria-hidden
      focusable="false"
      style={style}
    >
      <path d={d} fill="currentColor" transform={vertical ? `matrix(0 1 1 0 0 0)` : undefined} />
    </svg>
  )
}

export interface MicrotextProps {
  /** Words to repeat. Default 'POINTSMAX · TRANSFER · '. Keep it ours: never a bank or airline name. */
  text?: string
  /** How many repeats. Default 24. */
  repeat?: number
  className?: string
  style?: CSSProperties
}

/** A single line of tiny repeated text, as printed along the edge of a ticket. Decorative. */
export function Microtext({ text = 'POINTSMAX · TRANSFER · ', repeat = 24, className, style }: MicrotextProps) {
  return (
    <span aria-hidden className={['pma-microtext', className].filter(Boolean).join(' ')} style={style}>
      {text.repeat(repeat)}
    </span>
  )
}

/** Microtext on all four edges of a positioned parent, inset 5px. Decorative. */
export function MicroFrame({ text, className }: { text?: string; className?: string }) {
  return (
    <span aria-hidden className={['pma-microframe', className].filter(Boolean).join(' ')}>
      <Microtext text={text} />
      <Microtext text={text} />
      <Microtext text={text} repeat={10} />
      <Microtext text={text} repeat={10} />
    </span>
  )
}

/** The punched hole line at the stub (reads --pma-stub). Put it inside a positioned pass. */
export function PerfLine({ horizontal = false }: { horizontal?: boolean }) {
  return <span aria-hidden className={horizontal ? 'pma-perf-line pma-perf-line--h' : 'pma-perf-line'} />
}
