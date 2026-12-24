'use client'

import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { Behaviours, Track } from '@/lib/money/insight'
import { ASSETS, type Point } from '@/lib/money/portfolio'
import { Amount } from '../amount'
import { inShort, monthYear, percent, signed } from '../words'
import { kindColour, readPaint, useSeen, useSize, type Paint } from './kit'
import { WeavePainter, type WeaveRow, type WeaveSpot } from './weave-paint'

type Order = 'kind' | 'grown' | 'swing'
const ORDERS: { id: Order; name: string }[] = [
  { id: 'kind', name: 'By kind' },
  { id: 'grown', name: 'Most grown' },
  { id: 'swing', name: 'Wildest' },
]
const ALL = 'all'

/** How far a holding has come over the time it is shown. */
const grownBy = (t: Track): number => (t.prices[t.from] && t.prices[t.to] ? t.prices[t.to]! / t.prices[t.from]! - 1 : 0)

/** Every holding in every month: what it did, all at once, and one at a time under the lens. */
export function Weave({ tracks, points, b, onOpen }: { tracks: Track[]; points: Point[]; b: Behaviours; onOpen(key: string): void }) {
  const [order, setOrder] = useState<Order>('kind')
  const [box, size] = useSize<HTMLDivElement>()
  const seen = useSeen(box)
  const canvas = useRef<HTMLCanvasElement>(null)
  const painter = useRef<WeavePainter | null>(null)
  const names = useRef<HTMLOListElement>(null)
  const years = useRef<HTMLDivElement>(null)
  const [paint, setPaint] = useState<Paint | null>(null)
  const [spot, setSpot] = useState<{ key: string; col: number; x: number; y: number; w: number } | null>(null)

  const rows = useMemo(() => {
    const kinds = ASSETS.map((a) => a.id)
    const sorted = [...tracks].sort((x, y) => (order === 'grown' ? grownBy(y) - grownBy(x) : order === 'swing' ? (b.all.get(y.key)?.swing ?? 0) - (b.all.get(x.key)?.swing ?? 0) : kinds.indexOf(x.asset) - kinds.indexOf(y.asset) || y.value - x.value))
    const list = sorted.map((t, i): WeaveRow & { track: Track | null } => {
      const buys = t.added.filter((a) => a > 0).length
      return {
        key: t.key,
        track: t,
        rates: t.rates.slice(1),
        held: t.values.slice(1).map((v) => v > 0),
        // Something bought every month would be a dot in every square.
        bought: t.added.slice(1).map((a) => a > 0 && buys < (t.to - t.from) * 0.4),
        gap: order === 'kind' && i && sorted[i - 1].asset !== t.asset ? 7 : 0,
      }
    })
    return [...list, { key: ALL, track: null, rates: points.slice(1).map((p) => p.rate), held: points.slice(1).map(() => true), bought: [], gap: 12 }]
  }, [tracks, points, b, order])
  const gaps = rows.reduce((n, r) => n + r.gap, 0)
  const tall = rows.length * 23 + gaps

  useEffect(() => {
    if (!canvas.current) return
    const p = readPaint(canvas.current)
    const own = new WeavePainter(canvas.current, p, (tops, heights, cols) => {
      // Written straight to the page: these follow the pointer, sixty times a second.
      names.current?.querySelectorAll<HTMLElement>('li').forEach((li, i) => {
        li.style.transform = `translateY(${tops[i] + heights[i] / 2}px)`
      })
      years.current?.querySelectorAll<HTMLElement>('span').forEach((s) => {
        s.style.transform = `translateX(${cols[Number(s.dataset.col)]}px)`
      })
    })
    painter.current = own
    setPaint(p)
    return () => own.stop()
  }, [])
  useEffect(() => {
    if (paint && size.w) painter.current?.show(rows, size.w, tall)
  }, [paint, rows, size.w, tall])
  useEffect(() => {
    if (seen) painter.current?.enter()
  }, [seen, paint])

  const move = (e: PointerEvent<HTMLElement>) => {
    const at = e.currentTarget.getBoundingClientRect()
    const [x, y] = [e.clientX - at.left, e.clientY - at.top]
    painter.current?.move({ x, y })
    const s = painter.current?.spot(x, y) as WeaveSpot | null
    if (!s) return
    const place = painter.current!.box(s)
    setSpot({ key: rows[s.row].key, col: s.col, x: place.x + place.w / 2, y: place.y, w: size.w })
  }
  const leave = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return
    painter.current?.move(null)
    setSpot(null)
  }

  // The month that hurt most widely, in plain words.
  const wide = points.slice(1).map((p, i) => {
    const own = tracks.flatMap((t) => (t.rates[i + 1] === null ? [] : [{ t, r: t.rates[i + 1]! }]))
    return { p, fell: own.filter((o) => o.r < -0.005).length, of: own.length, best: own.filter((o) => o.r > 0.004).sort((x, y) => y.r - x.r)[0] }
  }).sort((x, y) => y.fell / (y.of || 1) - x.fell / (x.of || 1))[0]

  const row = spot ? rows.find((r) => r.key === spot.key) : undefined
  const point = spot ? points[spot.col + 1] : undefined
  const t = row?.track
  const rate = spot && row ? row.rates[spot.col] : null
  const heads = points.slice(1).flatMap((p, i) => (i === 0 || points[i].asOf.slice(0, 4) !== p.asOf.slice(0, 4) ? [{ i, name: p.asOf.slice(0, 4) }] : []))

  return (
    <section className="mo-section" aria-labelledby="mo-weave-h">
      <h2 id="mo-weave-h" className="pm-h2">What each one was doing</h2>
      <p className="mo-say">
        A square a month: green rose, clay fell, a dot is where you bought.
        {wide && wide.fell >= 3 ? <> {monthYear(wide.p.asOf)} hit {wide.fell} of the {wide.of} things you held{wide.best ? <>; {wide.best.t.short} went up {percent(wide.best.r)}</> : null}.</> : null}
      </p>
      <div className="mo-pick-row">
        <div className="mp-switch" role="group" aria-label="Order">{ORDERS.map((o) => <button key={o.id} type="button" aria-pressed={order === o.id} onClick={() => { setOrder(o.id); setSpot(null) }}>{o.name}</button>)}</div>
        <p className="mw__key" aria-hidden><span>−{percent(0.13, 0)}</span><i data-key="weave" /><span>+{percent(0.13, 0)} in a month</span></p>
      </div>
      <div className="mw">
        <div className="mw__years" ref={years} aria-hidden>{heads.map((h) => <span key={h.name} data-col={h.i}>{h.name}</span>)}</div>
        <ol className="mw__names" ref={names} style={{ height: tall }}>
          {rows.map((r) => (
            <li key={r.key} data-on={spot?.key === r.key ? '' : undefined}>
              {r.track ? (
                <button type="button" onClick={() => onOpen(r.key)}>
                  <i style={{ background: kindColour(r.track.asset) }} aria-hidden />
                  <span>{r.track.short}</span>
                  <b>{r.track.value ? signed(grownBy(r.track)) : 'Sold'}</b>
                </button>
              ) : <span className="mw__all">All together</span>}
            </li>
          ))}
        </ol>
        <div className="mw__cloth" ref={box} style={{ height: tall }} onPointerMove={move} onPointerDown={move} onPointerLeave={leave} onClick={(e) => { if (t && (e.nativeEvent as unknown as { pointerType?: string }).pointerType === 'mouse') onOpen(t.key) }}>
          <canvas ref={canvas} role="img" aria-label={`Each holding’s move in each of ${points.length - 1} months. Every holding opens from its name.`} />
          {spot && row && point && row.held[spot.col] ? (
            <div className="mr__tip mw__tip" style={{ transform: `translate(${spot.x}px, ${spot.y - 10}px)` }} data-flip={spot.x > spot.w / 2 ? '' : undefined}>
              <div>
                <strong>{t ? t.short : 'All together'}, {inShort(point.asOf)}</strong>
                <span className="mr__tip-big">{rate === null ? 'First held' : signed(rate, 1)}</span>
                {t ? <span>Worth <Amount paise={t.values[spot.col + 1]} /></span> : <span><Amount paise={point.grew} plus /> from the market</span>}
                {t && t.added[spot.col + 1] ? <span>{t.added[spot.col + 1] > 0 ? 'You bought' : 'You sold'} <Amount paise={Math.abs(t.added[spot.col + 1])} /></span> : null}
                {t && b.market[spot.col + 1] !== null ? <span className="pm-muted">Market {percent(b.market[spot.col + 1]!)}</span> : null}
              </div>
              {t ? <button type="button" className="mr__tip-open" onClick={() => onOpen(t.key)}>Open {t.short}</button> : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
