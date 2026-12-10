'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '../guide/cn'
import { Marker } from '../guide/art/flight/FlightArt'
import './flight-path.css'

/** Plays the marker along the path: `const flight = useFlight(); flight.play()` after a result changes. */
export function useFlight(): { run: number; play: () => void } {
  const [run, setRun] = useState(0)
  const play = useCallback(() => setRun((r) => r + 1), [])
  return { run, play }
}

export interface FlightPathProps {
  /** Left end: the card (a CardObject), or a label. */
  from: ReactNode
  /** Right end: the programme (an emblem from the assets set), or a figure. */
  to: ReactNode
  /** What travels: the assets set's plane or dot. Default: a small accent dot with a glow. */
  marker?: ReactNode
  /** Drawn over the arc (decorative artwork from the assets set). */
  art?: ReactNode
  /** Increment to fly the marker once more (useFlight().run). The first render does not fly. */
  run?: number
  /** Arc height as a share of the width (0 = straight). */
  bend?: number
  /** Under the arc, centred: a ratio, "within the cap". */
  label?: ReactNode
  /** The surface it sits on, for the default marker (the art library's plane). */
  tone?: 'paper' | 'night'
  className?: string
}

/**
 * The flight-path motif: a thin dashed arc from a card to a programme, with a
 * marker that travels it when the result changes. The arc and marker live in
 * one SVG with a fixed aspect, so the marker rides the curve exactly
 * (CSS offset-path in the SVG's own units) at any width. Decorative
 * (aria-hidden); the ends you pass in carry the meaning. Under reduced motion
 * the marker rests at the destination.
 */
export function FlightPath({ from, to, marker, art, run = 0, bend = 0.32, label, tone = 'night', className }: FlightPathProps) {
  const W = 400
  const H = Math.max(24, Math.round(W * bend * 0.5) + 20)
  const y0 = H - 10
  const d = `M 10 ${y0} Q ${W / 2} ${y0 - W * bend} ${W - 10} ${y0}`
  const flier = useRef<SVGGElement>(null)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = flier.current
    if (!el || typeof el.animate !== 'function') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.animate([{ offsetDistance: '0%', opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.85 }, { offsetDistance: '100%', opacity: 1 }], {
      duration: 1100,
      easing: 'cubic-bezier(0.6, 0, 0.2, 1)',
      fill: 'both',
    })
  }, [run])

  return (
    <div className={cn('pm-flight', className)}>
      <div className="pm-flight__end">{from}</div>
      <div className="pm-flight__arc">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" aria-hidden>
          <path d={d} className="pm-flight__path" />
          <circle cx="10" cy={y0} r="3" className="pm-flight__pin" />
          <circle cx={W - 10} cy={y0} r="3" className="pm-flight__pin" />
          <g ref={flier} className="pm-flight__marker" style={{ offsetPath: `path('${d}')` } as CSSProperties}>
            {marker ?? (
              <>
                <circle r="11" className="pm-flight__glow" />
                <Marker kind="plane" size={18} tone={tone} style={{ transform: 'translate(-9px, -9px)', overflow: 'visible' }} />
              </>
            )}
          </g>
        </svg>
        {art ? <div className="pm-flight__art" aria-hidden>{art}</div> : null}
        {label ? <div className="pm-flight__label">{label}</div> : null}
      </div>
      <div className="pm-flight__end">{to}</div>
    </div>
  )
}
