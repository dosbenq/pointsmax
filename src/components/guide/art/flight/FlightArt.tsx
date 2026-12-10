import type { CSSProperties, ReactNode } from 'react'
import './flight.css'

export interface Point {
  x: number
  y: number
}

/**
 * An arc from `a` to `b` that bows upward like a great circle drawn on a flat map. `lift` is the
 * bow as a fraction of the distance (default 0.28). Returns an SVG path in the same pixel space.
 */
export function arcPath(a: Point, b: Point, lift = 0.28): string {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dist = Math.hypot(dx, dy) || 1
  // Normal pointing "up" the screen, so arcs always bow towards the sky.
  let nx = -dy / dist
  let ny = dx / dist
  if (ny > 0) {
    nx = -nx
    ny = -ny
  }
  const h = dist * lift
  const c1 = { x: a.x + dx * 0.25 + nx * h, y: a.y + dy * 0.25 + ny * h }
  const c2 = { x: a.x + dx * 0.75 + nx * h, y: a.y + dy * 0.75 + ny * h }
  const f = (v: number) => Math.round(v * 10) / 10
  return `M${f(a.x)} ${f(a.y)}C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(b.x)} ${f(b.y)}`
}

export type MarkerKind = 'plane' | 'dot' | 'spark'
export type FlightTone = 'night' | 'paper'

export interface MarkerProps {
  /** Glyph: a small generic aircraft seen from above, a dot with a halo, or a four-point spark. Default 'plane'. */
  kind?: MarkerKind
  /** Size in px. Default 16. */
  size?: number
  /** Surface it sits on. Default 'night'. */
  tone?: FlightTone
  className?: string
  style?: CSSProperties
}

/** The travelling glyph. Points right (0deg); rotate it, or let PathArc orient it along the path. Decorative. */
export function Marker({ kind = 'plane', size = 16, tone = 'night', className, style }: MarkerProps) {
  return (
    <svg className={['pma-marker', className].filter(Boolean).join(' ')} data-tone={tone} data-kind={kind} width={size} height={size} viewBox="-12 -12 24 24" aria-hidden focusable="false" style={style}>
      {kind === 'plane' ? (
        <path d="M10.5 0c0-.9-.8-1.3-1.8-1.3H3.4L-2.6-9.6h-2.1L-1.4-1.3h-4.4l-2.1-2.8h-1.6l1.1 4.1-1.1 4.1h1.6l2.1-2.8h4.4l-3.3 8.3h2.1l6-8.3h5.3c1 0 1.8-.4 1.8-1.3Z" className="pma-marker__fill" />
      ) : kind === 'spark' ? (
        <path d="M0-8Q1-1 8 0Q1 1 0 8Q-1 1-8 0Q-1-1 0-8Z" className="pma-marker__fill" />
      ) : (
        <>
          <circle r="7" className="pma-marker__halo" />
          <circle r="3.4" className="pma-marker__fill" />
        </>
      )}
    </svg>
  )
}

export interface PathArcProps {
  /** Canvas size in px. Positions are in this space; the SVG is drawn 1:1 (no scaling) so motion paths match. */
  width: number
  height: number
  from: Point
  to: Point
  /** Bow of the arc, fraction of distance. Default 0.28. */
  lift?: number
  /** Surface. Default 'night'. */
  tone?: FlightTone
  /** Draw origin and destination nodes. Default true. */
  nodes?: boolean
  /** Marker glyph, or null for none. Default 'plane'. */
  marker?: MarkerKind | null
  /** Run the marker along the arc. Default true. Reduced motion shows it at rest at the destination. */
  play?: boolean
  /** Flight time in ms. Default 2400. */
  duration?: number
  /** Delay before take-off in ms. Default 0. */
  delay?: number
  /** Repeat the flight (with a pause). Default false: fly once and land. */
  loop?: boolean
  /** Let the dashes flow towards the destination (a cheap paint animation). Default false. */
  flow?: boolean
  /** Emphasise this arc (brighter, thicker). Default true. */
  active?: boolean
  className?: string
  style?: CSSProperties
  /** Overlaid content (for example a card at `from` and an emblem at `to`), absolutely positioned by you. */
  children?: ReactNode
}

function FlightLine({ d, from, to, nodes, marker, tone, play, duration, delay, loop, flow, active }: Required<Pick<PathArcProps, 'nodes' | 'tone' | 'play' | 'duration' | 'delay' | 'loop' | 'flow' | 'active'>> & { d: string; from: Point; to: Point; marker: MarkerKind | null }) {
  const vars = { '--pma-dur': `${duration}ms`, '--pma-delay': `${delay}ms`, offsetPath: `path('${d}')` } as CSSProperties
  return (
    <g className="pma-arc" data-active={active ? '' : undefined} data-tone={tone}>
      <path d={d} className="pma-arc__line" data-flow={flow ? '' : undefined} />
      {nodes ? (
        <>
          <circle cx={from.x} cy={from.y} r="4" className="pma-arc__origin" />
          <circle cx={to.x} cy={to.y} r="5.5" className="pma-arc__dest" />
          <circle cx={to.x} cy={to.y} r="5.5" className="pma-arc__pulse" style={{ '--pma-delay': `${delay + duration}ms` } as CSSProperties} data-play={play ? '' : undefined} />
        </>
      ) : null}
      {marker ? (
        <foreignObject x="0" y="0" width="1" height="1" overflow="visible">
          <div className="pma-arc__rider" data-play={play ? '' : undefined} data-loop={loop ? '' : undefined} style={vars}>
            <Marker kind={marker} tone={tone} />
          </div>
        </foreignObject>
      ) : null}
    </g>
  )
}

/**
 * One dashed arc from a card to a programme, with nodes and a marker that flies along it.
 * Purely presentational: the foundation's FlightPath decides positions, timing and content.
 */
export function PathArc({ width, height, from, to, lift = 0.28, tone = 'night', nodes = true, marker = 'plane', play = true, duration = 2400, delay = 0, loop = false, flow = false, active = true, className, style, children }: PathArcProps) {
  const d = arcPath(from, to, lift)
  return (
    <div className={['pma-flight', className].filter(Boolean).join(' ')} style={{ width, height, ...style }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden focusable="false" className="pma-flight__svg">
        <FlightLine d={d} from={from} to={to} nodes={nodes} marker={marker} tone={tone} play={play} duration={duration} delay={delay} loop={loop} flow={flow} active={active} />
      </svg>
      {children}
    </div>
  )
}

export interface PathFanProps extends Omit<PathArcProps, 'to' | 'active'> {
  /** Destinations. Keys are used for React and for `active`. */
  to: (Point & { key: string })[]
  /** Keys to emphasise; the others are drawn quietly. Default: all. */
  active?: string[]
  /** Delay between successive take-offs, ms. Default 140. */
  stagger?: number
}

/** One origin fanning out to many destinations: one card to several programmes. */
export function PathFan({ width, height, from, to, lift = 0.24, tone = 'night', nodes = true, marker = 'dot', play = true, duration = 2000, delay = 0, loop = false, flow = false, active, stagger = 140, className, style, children }: PathFanProps) {
  return (
    <div className={['pma-flight', className].filter(Boolean).join(' ')} style={{ width, height, ...style }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden focusable="false" className="pma-flight__svg">
        {to.map((t, i) => (
          <FlightLine
            key={t.key}
            d={arcPath(from, t, lift)}
            from={from}
            to={t}
            nodes={nodes}
            marker={marker}
            tone={tone}
            play={play}
            duration={duration}
            delay={delay + i * stagger}
            loop={loop}
            flow={flow}
            active={!active || active.includes(t.key)}
          />
        ))}
        {nodes ? <circle cx={from.x} cy={from.y} r="9" className="pma-arc__hub" data-tone={tone} /> : null}
      </svg>
      {children}
    </div>
  )
}
