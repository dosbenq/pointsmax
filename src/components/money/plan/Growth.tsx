'use client'

import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { axisAmount, axisSteps } from '../words'

export interface GrowthBar {
  year: number
  /** Under the bar: a calendar year, or an age. */
  name: string
  paid: number
  worth: number
  /** What the cards added on top. */
  cards: number
}

/**
 * A bar a year: what was put in at the foot, what it grew above it, and what
 * the cards paid in on top. Pointing, touching or the arrow keys read a year.
 */
export function Growth({ bars, at, onAt, takeover, label }: { bars: GrowthBar[]; at: number | null; onAt(i: number | null): void; takeover: number | null; label: string }) {
  const steps = axisSteps(Math.max(...bars.map((b) => b.worth + b.cards), 1), 3)
  const top = steps.at(-1) || 1
  const every = bars.length > 24 ? 5 : bars.length > 12 ? 3 : bars.length > 7 ? 2 : 1
  const read = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    onAt(Math.min(bars.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * bars.length))))
  }
  const keys = (e: KeyboardEvent) => {
    const now = at ?? bars.length - 1
    const next = { ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1, Home: 0, End: bars.length - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    onAt(Math.min(bars.length - 1, Math.max(0, next)))
  }
  const shown = bars[at ?? bars.length - 1]
  return (
    <div className="mk-growth" data-reading={at !== null ? '' : undefined}>
      <div className="mk-growth__plot">
        {steps.slice(1).map((s) => <span key={s} className="mk-growth__rule" style={{ bottom: `${(s / top) * 100}%` }} aria-hidden><b>{axisAmount(s)}</b></span>)}
        <div
          className="mk-growth__bars" style={{ '--n': bars.length } as CSSProperties} tabIndex={0} role="slider" aria-label={label} aria-valuemin={1} aria-valuemax={bars.length} aria-valuenow={(at ?? bars.length - 1) + 1}
          aria-valuetext={`${shown.name}: put in Rs ${axisAmount(shown.paid)}, worth Rs ${axisAmount(shown.worth + shown.cards)}`}
          onPointerMove={read} onPointerDown={read} onPointerLeave={(e) => { if (e.pointerType === 'mouse') onAt(null) }} onKeyDown={keys} onBlur={() => onAt(null)}
        >
          {bars.map((b, i) => {
            const paid = Math.min(b.paid, b.worth)
            return (
              <span key={b.year} className="mk-growth__bar" data-at={at === i ? '' : undefined} data-takeover={takeover === i ? '' : undefined}>
                {b.cards ? <i data-part="cards" style={{ height: `${(b.cards / top) * 100}%` }} /> : null}
                <i data-part="grew" style={{ height: `${((b.worth - paid) / top) * 100}%` }} />
                <i data-part="paid" style={{ height: `${(paid / top) * 100}%` }} />
              </span>
            )
          })}
        </div>
      </div>
      <div className="mk-growth__names" style={{ '--n': bars.length } as CSSProperties} aria-hidden>
        {bars.map((b, i) => <span key={b.year} data-at={at === i ? '' : undefined}>{(at === null ? (bars.length - 1 - i) % every === 0 : at === i || ((bars.length - 1 - i) % every === 0 && Math.abs(at - i) > every / 2)) ? b.name : ''}</span>)}
      </div>
    </div>
  )
}
