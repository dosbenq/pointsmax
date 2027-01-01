'use client'

import type { CSSProperties } from 'react'
import { axisSteps } from '../words'
import { everyFor, named, reading } from './reading'
import { useWords } from '../region'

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
  const write = useWords()
  const steps = axisSteps(Math.max(...bars.map((b) => b.worth + b.cards), 1), 3)
  const top = steps.at(-1) || 1
  const every = everyFor(bars.length)
  const shown = bars[at ?? bars.length - 1]
  return (
    <div className="mk-growth" data-reading={at !== null ? '' : undefined}>
      <div className="mk-growth__plot">
        {steps.slice(1).map((s) => <span key={s} className="mk-growth__rule" style={{ bottom: `${(s / top) * 100}%` }} aria-hidden><b>{write.axisAmount(s)}</b></span>)}
        <div
          className="mk-growth__bars" style={{ '--n': bars.length } as CSSProperties} aria-label={label} {...reading(bars.length, at, onAt)}
          aria-valuetext={`${shown.name}: put in ${write.axisSaid(shown.paid)}, worth ${write.axisSaid(shown.worth + shown.cards)}`}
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
        {bars.map((b, i) => <span key={b.year} data-at={at === i ? '' : undefined}>{named(i, bars.length, at, every) ? b.name : ''}</span>)}
      </div>
    </div>
  )
}
