'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { Track } from '@/lib/money/insight'
import type { AssetId, Point } from '@/lib/money/portfolio'
import { Amount, useHidden } from '../amount'
import { inShort, percent, signed } from '../words'
import { byMouse, calm, clamp, kindColour, moveRgb, readPaint, useSize, type Paint } from './kit'
import { bedOrder, riverLayout, type View } from './river-layout'
import { RiverPainter } from './river-paint'
import { useWords } from '../region'

export type Tint = 'gain' | 'kind'

export interface RiverProps {
  tracks: Track[]
  points: Point[]
  /** The first point of the stretch shown. */
  start: number
  view: View
  tint: Tint
  only: AssetId | null
  /** The point being read; null for the latest. */
  at: number | null
  onAt(i: number | null): void
  onOpen(key: string): void
  /** The words over the river's quiet corner. */
  children: ReactNode
  /** The controls over its other corner. */
  tools: ReactNode
  label: string
}

const useBrowserLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect
const [TOP, AXIS, TIDE] = [64, 26, 84]

/**
 * Every holding as a band, as thick as it was worth, from the first statement
 * to the last. Pointing reads a month and a holding; a click opens it.
 */
export function River({ tracks, points, start, view, tint, only, at, onAt, onOpen, children, tools, label }: RiverProps) {
  const write = useWords()
  const [stage, size] = useSize<HTMLDivElement>()
  const [words, clear] = useSize<HTMLDivElement>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const painter = useRef<RiverPainter | null>(null)
  const [paint, setPaint] = useState<Paint | null>(null)
  const [key, setKey] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const hidden = useHidden()

  const wide = size.w >= 900
  const bands = useMemo(() => bedOrder(tracks), [tracks])
  const byKey = useMemo(() => new Map(tracks.map((t) => [t.key, t])), [tracks])
  // The page's own column ends here, so the names line up with everything below.
  const margin = Math.max(0, (size.w - 1152) / 2) + clamp(size.w * 0.02 + 12.8, 20, 48)
  const right = wide ? size.w - margin - 186 : size.w - 14
  const floor = size.h - AXIS - TIDE
  const corner = useMemo(() => (wide ? { w: margin + clear.w, h: clear.h + 34 } : { w: 0, h: 0 }), [wide, margin, clear.w, clear.h])

  const layout = useMemo(() => (size.w && size.h ? riverLayout({ tracks: bands, points, start, view, only, space: { right, top: wide ? TOP : 12, floor, clear: corner } }) : null), [bands, points, start, view, only, right, floor, corner, wide, size.w, size.h])

  const colours = useMemo(() => {
    if (!paint) return null
    return bands.map((t) => points.map((_, i) => {
      if (tint === 'kind') return paint.kind[t.asset]
      const base = t.prices[Math.max(t.from, start)]
      const now = t.prices[clamp(i, Math.max(t.from, start), t.to)]
      const grown = base && now ? now / base - 1 : 0
      return moveRgb(paint, grown, grown < 0 ? 0.4 : 1)
    }))
  }, [paint, bands, points, tint, start])

  const tide = useMemo(() => points.map((p) => (only ? p.moves.filter((m) => m.asset === only).reduce((n, m) => n + m.grew, 0) : p.grew)), [points, only])

  useEffect(() => {
    if (!canvas.current) return
    const p = readPaint(canvas.current)
    const own = new RiverPainter(canvas.current, p)
    painter.current = own
    setPaint(p)
    return () => own.stop()
  }, [])
  useBrowserLayout(() => {
    if (layout && colours) painter.current?.show({ layout, colours, tide, w: size.w, h: size.h, tideAt: floor + AXIS + TIDE * 0.52, tideReach: TIDE * 0.42, names: wide, lines: view === 'race' })
  }, [layout, colours, tide, size.w, size.h, floor, wide, view])
  useEffect(() => painter.current?.point({ at, key }), [at, key])

  // Playing walks the months; pointing at the river, or the end, stops it.
  useEffect(() => {
    if (!playing) return
    const id = window.setTimeout(() => {
      const next = (at ?? start) + 1
      if (next >= points.length - 1) {
        setPlaying(false)
        onAt(null)
      } else onAt(next)
    }, clamp(5200 / (points.length - start), 60, 260))
    return () => window.clearTimeout(id)
  }, [playing, at, start, points.length, onAt])

  const read = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    return painter.current?.read(e.clientX - box.left, e.clientY - box.top) ?? { at: null, key: null }
  }
  const move = (e: PointerEvent<HTMLElement>) => {
    const m = read(e)
    setPlaying(false)
    onAt(m.at === points.length - 1 ? null : m.at)
    setKey(m.key)
  }
  const leave = (e: PointerEvent<HTMLElement>) => {
    // A finger lifts after every touch; what it chose stays.
    if (e.pointerType !== 'mouse') return
    onAt(null)
    setKey(null)
  }
  const keys = (e: KeyboardEvent) => {
    const now = at ?? points.length - 1
    const to = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: start, End: points.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    setPlaying(false)
    const next = clamp(to, start, points.length - 1)
    onAt(next === points.length - 1 ? null : next)
  }
  const play = () => {
    if (calm()) return
    setKey(null)
    if (!playing) onAt(start)
    setPlaying((p) => !p)
  }

  const here = at ?? points.length - 1
  const held = key ? byKey.get(key) : undefined
  const worth = held?.values[here] ?? 0
  const rate = held?.rates[here] ?? null
  const base = held ? Math.max(held.from, start) : 0
  const grown = held?.prices[here] && held.prices[base] ? held.prices[here]! / held.prices[base]! - 1 : null
  const x = layout ? layout.xs[here] : 0
  const band = layout?.bands.find((b) => b.key === key)
  const tipTop = band ? clamp((band.low[here] + band.high[here]) / 2 - 44, 8, floor - 96) : 0
  const flip = x > right - 250
  const years = layout ? points.flatMap((p, i) => (i >= start && (i === start ? Number(p.asOf.slice(5, 7)) <= 9 : points[i - 1].asOf.slice(0, 4) !== p.asOf.slice(0, 4)) ? [{ x: i === start ? layout.xs[i] : (layout.xs[i - 1] + layout.xs[i]) / 2, name: p.asOf.slice(0, 4) }] : [])).filter((y) => wide || y.x < size.w - 150) : []

  return (
    <div className="mr" data-wide={wide ? '' : undefined}>
      <div className="mr__words" ref={words}>{children}</div>
      <div className="mr__tools">{tools}</div>
      <div
        ref={stage}
        className="mr__stage"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={start}
        aria-valuemax={points.length - 1}
        aria-valuenow={here}
        aria-valuetext={`${inShort(points[here].asOf)}${hidden ? '' : `, ${write.spoken(points[here].total)}`}`}
        data-over={held ? '' : undefined}
        onKeyDown={keys}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={leave}
        onClick={(e) => {
          if (key && byMouse(e)) onOpen(key)
        }}
      >
        <canvas ref={canvas} aria-hidden />
        <div className="mr__years" style={{ top: floor + 7 }} aria-hidden>{years.map((y) => <span key={y.name} style={{ left: Math.max(y.x, wide ? margin : 20) }}>{y.name}</span>)}</div>
        {layout?.ticks.map((t) => <span key={t.times} className="mr__tick" style={{ top: t.y }} aria-hidden>{t.times === 1 ? 'Where each began' : `${t.times}×`}</span>)}
        {held && worth > 0 && layout ? (
          <div className="mr__tip" style={{ transform: `translate(${flip ? x - 14 : x + 14}px, ${tipTop}px)` }} data-flip={flip ? '' : undefined}>
            <div>
              <strong>{held.short}</strong>
              <span className="mr__tip-big"><Amount paise={worth} /></span>
              <span>{rate === null ? (held.from > 0 && here === held.from ? 'Bought by this month' : 'In your first statement') : <><i data-way={rate < 0 ? 'down' : 'up'} aria-hidden />{percent(Math.abs(rate))} {rate < 0 ? 'down' : 'up'} in the month</>}</span>
              {grown !== null && here > base ? <span>{Math.abs(grown) < 0.01 ? 'Back' : `${percent(Math.abs(grown), 0)} ${grown < 0 ? 'below' : 'above'}`} where it {base === held.from ? 'began' : 'was at the start'}</span> : null}
            </div>
            <button type="button" className="mr__tip-open" onClick={() => onOpen(held.key)}>Open {held.short}</button>
          </div>
        ) : null}
      </div>
      {wide && layout ? (
        <ul className="mr__names" style={{ left: right + 24 }} aria-label="Open a holding">
          {layout.labels.map((l) => {
            const t = byKey.get(l.key)!
            const first = t.prices[Math.max(t.from, start)]
            const last = t.prices[t.to]
            return (
              <li key={l.key} style={{ transform: `translateY(${l.y}px)` }} data-quiet={key && key !== l.key ? '' : undefined}>
                <button type="button" onClick={() => onOpen(l.key)} onPointerEnter={() => setKey(l.key)} onPointerLeave={() => setKey(null)} onFocus={() => setKey(l.key)} onBlur={() => setKey(null)}>
                  {tint === 'kind' ? <i style={{ background: kindColour(t.asset) }} aria-hidden /> : null}
                  <span>{t.short}</span>
                  <b>{view === 'race' ? (first && last ? signed(last / first - 1) : '') : view === 'mix' ? percent(t.values.at(-1)! / (tracks.reduce((n, o) => n + (!only || o.asset === only ? o.values.at(-1)! : 0), 0) || 1), 0) : hidden ? '' : write.axisAmount(t.values.at(-1)!)}</b>
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
      {points.length > 3 ? <button type="button" className="mr__play" aria-pressed={playing} onClick={play} style={{ top: `calc(100% - ${TIDE + AXIS}px)`, left: wide ? right + 24 : undefined }}>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>{playing ? <path d="M4 3h3v10H4zM9 3h3v10H9z" /> : <path d="M4.5 2.6v10.8L13 8z" />}</svg>
        {playing ? 'Stop' : 'Play it back'}
      </button> : null}
    </div>
  )
}
