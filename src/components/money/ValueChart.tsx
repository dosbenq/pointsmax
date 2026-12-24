'use client'

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useHidden } from './amount'
import { axisAmount, axisSteps, monthYear } from './words'

export interface ChartPoint {
  asOf: string
  value: number
  /** Drawn as steps in grey: money goes in on a day, it does not drift in. */
  put: number
  /** No statement for the months just before: the line there is a guess, so it is dotted. */
  gap: boolean
}

const [W, H] = [1000, 300]

/** Value against what was put in, over time. Point, tap or use the arrow keys to read any month. */
export function ValueChart({ points, chosen, onChoose, label, names, format = axisAmount, read, small = false }: { points: ChartPoint[]; chosen: number | null; onChoose(i: number | null): void; label: string; names?: [string, string]; format?(n: number): string; read(i: number): ReactNode; small?: boolean }) {
  const [over, setOver] = useState<number | null>(null)
  const hidden = useHidden()
  const times = points.map((p) => Date.parse(p.asOf))
  const [t0, t1] = [times[0], times.at(-1)!]
  const steps = axisSteps(Math.max(...points.map((p) => Math.max(p.value, p.put)), 1))
  const top = steps.at(-1) || 1
  const x = (i: number) => (t1 > t0 ? ((times[i] - t0) / (t1 - t0)) * W : W)
  const y = (n: number) => H - (Math.max(0, n) / top) * H
  const at = over ?? chosen ?? points.length - 1

  const nearest = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    return points.reduce((best, _, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0)
  }
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: points.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    setOver(null)
    onChoose(Math.min(points.length - 1, Math.max(0, to)))
  }

  const solid: string[] = []
  const dotted: string[] = []
  points.forEach((p, i) => {
    if (!i) return
    const from = `${x(i - 1)},${y(points[i - 1].value)}`
    ;(p.gap ? dotted : solid).push(`M${from}L${x(i)},${y(p.value)}`)
  })
  const put = points.map((p, i) => (i ? `H${x(i)}V${y(p.put)}` : `M${x(0)},${y(p.put)}`)).join('')
  const area = `M${points.map((p, i) => `${x(i)},${y(p.value)}`).join('L')}L${x(points.length - 1)},${H}L${x(0)},${H}Z`
  const years = points.flatMap((p, i) => (i === 0 ? p.asOf.slice(5, 7) <= '03' : points[i - 1].asOf.slice(0, 4) !== p.asOf.slice(0, 4)) ? [{ at: x(i), name: p.asOf.slice(0, 4) }] : [])
  const place = (i: number) => `${(x(i) / W) * 100}%`

  return (
    <div className="mo-chart" data-small={small ? '' : undefined}>
      <div className="mo-chart__read" aria-live="off">{read(at)}</div>
      {names ? <p className="mo-chart__key" aria-hidden><span><i data-line="value" />{names[0]}</span><span><i data-line="put" />{names[1]}</span></p> : null}
      <div className="mo-chart__body">
        <div className="mo-chart__axis" aria-hidden>{steps.map((s) => <span key={s} style={{ bottom: `${(s / top) * 100}%` }}>{hidden ? '' : format(s)}</span>)}</div>
        <div
          className="mo-chart__plot"
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={points.length - 1}
          aria-valuenow={at}
          aria-valuetext={monthYear(points[at].asOf)}
          onKeyDown={keys}
          onPointerMove={(e) => setOver(nearest(e))}
          onPointerLeave={() => setOver(null)}
          onClick={(e) => onChoose(nearest(e as unknown as PointerEvent<HTMLElement>))}
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
            {steps.map((s) => <line key={s} x1="0" x2={W} y1={y(s)} y2={y(s)} />)}
            <path data-area d={area} />
            <path data-line="put" d={put} />
            {dotted.length ? <path data-line="value" data-dotted d={dotted.join('')} /> : null}
            <path data-line="value" d={solid.join('')} />
          </svg>
          {over === null && chosen === null ? null : <span className="mo-chart__at" style={{ left: place(at) }} aria-hidden />}
          <span className="mo-chart__dot" style={{ left: place(at), top: `${(y(points[at].value) / H) * 100}%` }} aria-hidden />
        </div>
      </div>
      <div className="mo-chart__years" aria-hidden>{years.map((v) => <span key={v.name} style={{ left: `${(v.at / W) * 100}%` }}>{v.name}</span>)}</div>
    </div>
  )
}
