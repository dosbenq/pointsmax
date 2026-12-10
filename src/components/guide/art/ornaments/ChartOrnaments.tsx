import type { CSSProperties } from 'react'
import './ornaments.css'

export type OrnamentTone = 'paper' | 'night'

/** Point on a circle; angles in degrees, 0 at 12 o'clock, clockwise (as donuts are usually drawn). */
export function polar(cx: number, cy: number, r: number, deg: number) {
  const t = ((deg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) }
}

export interface RingCapProps {
  /** Ring centre and radius (centre of the stroke), in the host SVG's units. */
  cx: number
  cy: number
  r: number
  /** Where the segment ends, degrees clockwise from 12 o'clock. */
  angle: number
  /** Ring thickness; the cap is drawn a little larger. */
  thickness: number
  /** Cap fill. Default currentColor. */
  color?: string
  tone?: OrnamentTone
}

/**
 * A round end-cap for a donut segment: a bead slightly proud of the ring, with a hairline rim that
 * separates it from the next segment. Returns an SVG <g>: place it inside the Donut's own <svg>.
 */
export function RingCap({ cx, cy, r, angle, thickness, color = 'currentColor', tone = 'paper' }: RingCapProps) {
  const p = polar(cx, cy, r, angle)
  const rr = thickness * 0.62
  return (
    <g className="pma-ringcap" data-tone={tone} aria-hidden>
      <circle cx={p.x} cy={p.y} r={rr + 1} className="pma-ringcap__rim" />
      <circle cx={p.x} cy={p.y} r={rr} fill={color} />
      <circle cx={p.x - rr * 0.3} cy={p.y - rr * 0.3} r={rr * 0.32} className="pma-ringcap__glint" />
    </g>
  )
}

export interface RingTicksProps {
  cx: number
  cy: number
  /** Radius of the tick ring (put it just outside the donut). */
  r: number
  /** Number of ticks. Default 36 (every 10 degrees). */
  count?: number
  /** Every nth tick is long. Default 9 (quarters). */
  major?: number
  /** Tick length; majors are twice. Default 3. */
  length?: number
  tone?: OrnamentTone
}

/** A bezel of tick marks around a donut, like a watch dial. SVG <g>, decorative. */
export function RingTicks({ cx, cy, r, count = 36, major = 9, length = 3, tone = 'paper' }: RingTicksProps) {
  let d = ''
  for (let i = 0; i < count; i++) {
    const a = (i / count) * 360
    const len = i % major === 0 ? length * 2 : length
    const p0 = polar(cx, cy, r, a)
    const p1 = polar(cx, cy, r + len, a)
    d += `M${p0.x.toFixed(2)} ${p0.y.toFixed(2)}L${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`
  }
  return <path d={d} className="pma-ticks" data-tone={tone} aria-hidden />
}

export interface TickRuleProps {
  /** Width in px. */
  width: number
  /** Number of intervals. Default 10. */
  ticks?: number
  /** Every nth tick is tall. Default 5. */
  major?: number
  /** Height in px. Default 8. */
  height?: number
  tone?: OrnamentTone
  className?: string
  style?: CSSProperties
}

/** A fine ruler for the scale under a BarList or a cap meter. Decorative. */
export function TickRule({ width, ticks = 10, major = 5, height = 8, tone = 'paper', className, style }: TickRuleProps) {
  let d = `M0.5 ${height - 0.5}H${width - 0.5}`
  for (let i = 0; i <= ticks; i++) {
    const x = 0.5 + ((width - 1) * i) / ticks
    d += `M${x.toFixed(2)} ${height - 0.5}V${i % major === 0 ? 0.5 : height * 0.45}`
  }
  return (
    <svg className={['pma-tickrule', className].filter(Boolean).join(' ')} data-tone={tone} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden focusable="false" style={style}>
      <path d={d} />
    </svg>
  )
}

export interface SparkDividerProps {
  /** Width in px. Default 240. */
  width?: number
  /** Seed for the line's shape; same seed, same line. Default 'pointsmax'. */
  seed?: string
  tone?: OrnamentTone
  className?: string
}

/**
 * A section divider in the shape of a small sparkline that ends in a dot, like a flight path
 * settling: hairline, quiet, never data. Use between stat groups. Decorative.
 */
export function SparkDivider({ width = 240, seed = 'pointsmax', tone = 'paper', className }: SparkDividerProps) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const rnd = () => ((h = Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0) / 4294967296
  const H = 14
  const n = 9
  const pts: string[] = []
  for (let i = 0; i <= n; i++) {
    const x = 6 + ((width * 0.42 - 6) * i) / n
    const y = i === n ? H / 2 : H / 2 + (rnd() - 0.5) * H * 0.7 * (1 - i / n)
    pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`)
  }
  return (
    <svg className={['pma-spark', className].filter(Boolean).join(' ')} data-tone={tone} width={width} height={H} viewBox={`0 0 ${width} ${H}`} aria-hidden focusable="false">
      <path d={`M${pts.join('L')}`} className="pma-spark__line" />
      <path d={`M${(width * 0.42 + 6).toFixed(1)} ${H / 2}H${width - 10}`} className="pma-spark__rule" />
      <circle cx={6} cy={pts[0].split(' ')[1]} r="1.6" className="pma-spark__dot" />
      <circle cx={width - 5} cy={H / 2} r="2.6" className="pma-spark__end" />
    </svg>
  )
}

/** Four hairline corner brackets inside a positioned stat tile, like a viewfinder. Decorative. */
export function TileCorners({ tone = 'paper', size = 10, inset = 8 }: { tone?: OrnamentTone; size?: number; inset?: number }) {
  return <span aria-hidden className="pma-corners" data-tone={tone} style={{ '--pma-c': `${size}px`, '--pma-ci': `${inset}px` } as CSSProperties} />
}
