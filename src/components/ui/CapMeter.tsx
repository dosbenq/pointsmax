import type { CSSProperties, ReactNode } from 'react'
import type { Allowance } from '@/lib/guide/calc'
import { allowanceScope, allowanceText, formatNumber, periodWord, thisPeriod } from '@/lib/guide/calc/format'
import { cn } from '../guide/cn'
import './cap-meter.css'

export interface MeterSegment {
  id: string
  /** Who uses this part: "Aeroplan", "This transfer". */
  label: string
  /** In the allowance's own unit. */
  amount: number
  /** The transfer being looked at (drawn solid in the accent); others are hatched. */
  current?: boolean
}

export interface CapMeterProps {
  /** The allowance (from transfer().allowances[i].allowance or allowancesForCard()). */
  allowance: Pick<Allowance, 'amount' | 'unit' | 'counts' | 'period'> & Partial<Pick<Allowance, 'shared' | 'sharedWith' | 'counts' | 'readAsYear' | 'group' | 'per' | 'id' | 'card'>>
  /** What draws on it, in order. Several partners can share one allowance. */
  segments: MeterSegment[]
  /** The card's points name, for the unit ("EDGE Miles", "Reward Points"). */
  pointsName: string
  /** What was asked of the current transfer, when it was more than the allowance let through: drawn past the end. */
  asked?: number
  /** Replaces the default title ("30,000 EDGE Miles a year"). */
  title?: ReactNode
  /** Hide the legend (when the page states it). */
  legend?: boolean
  className?: string
}

/**
 * An allowance at a glance: the whole bar is what the bank allows in its
 * period, filled parts are what transfers use (the current one solid, the
 * others hatched, each named in the legend, so colour is never the only
 * cue), and the rest is what is left. Asking for more than fits shows an
 * overflow past the end, "not moved". Fills animate by transform when
 * values change; server-rendered in place.
 */
export function CapMeter({ allowance, segments, pointsName, asked, title, legend = true, className }: CapMeterProps) {
  const total = Math.max(1, allowance.amount)
  const used = segments.reduce((s, x) => s + Math.max(0, x.amount), 0)
  const left = Math.max(0, total - used)
  const current = segments.find((s) => s.current)
  const over = asked !== undefined && current ? Math.max(0, asked - current.amount) : 0
  const visible = segments.filter((s) => s.amount > 0)
  const parts = visible.map((s, i) => {
    const before = visible.slice(0, i).reduce((sum, x) => sum + x.amount, 0)
    const start = Math.min(1, before / total)
    return { ...s, start, width: Math.min(1 - start, s.amount / total) }
  })
  const unit = allowance.counts === 'programme_units' ? allowance.unit : allowance.unit === 'points' ? pointsName : allowance.unit
  const summary = `${formatNumber(used)} of ${formatNumber(total)} ${unit} used ${thisPeriod(allowance.period)}, ${formatNumber(left)} left`
  return (
    <figure className={cn('pm-meter', className)}>
      <figcaption className="pm-meter__head">
        <span className="pm-meter__title">{title ?? allowanceText(allowance, pointsName)}</span>
        {allowance.shared !== undefined ? <span className="pm-meter__scope">{allowanceScope(allowance as Allowance)}</span> : null}
      </figcaption>
      <div
        className="pm-meter__track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.min(total, used)}
        aria-valuetext={summary}
        aria-label={`Allowance ${periodWord(allowance.period)}`}
      >
        {parts.map((p) => (
          <span
            key={p.id}
            className="pm-meter__fill"
            data-current={p.current ? 'true' : 'false'}
            style={{ '--start': p.start, '--width': p.width } as CSSProperties}
          />
        ))}
        {/* Quarter ticks, so a reader can judge a fraction without numbers. */}
        <span aria-hidden className="pm-meter__ticks" />
        {over > 0 ? <span aria-hidden className="pm-meter__over" style={{ '--over': Math.min(0.35, over / total) } as CSSProperties} /> : null}
      </div>
      {legend ? (
        <ul className="pm-meter__legend">
          {parts.map((p) => (
            <li key={p.id} data-current={p.current ? 'true' : 'false'}>
              <span aria-hidden className="pm-meter__swatch" />
              <span>{p.label}</span>
              <span className="pm-meter__value">{formatNumber(p.amount)}</span>
            </li>
          ))}
          <li data-left="true">
            <span aria-hidden className="pm-meter__swatch" />
            <span>Left {thisPeriod(allowance.period)}</span>
            <span className="pm-meter__value">{formatNumber(left)}</span>
          </li>
          {over > 0 ? (
            <li data-over="true">
              <span aria-hidden className="pm-meter__swatch" />
              <span>Asked for but not moved</span>
              <span className="pm-meter__value">{formatNumber(over)}</span>
            </li>
          ) : null}
        </ul>
      ) : null}
    </figure>
  )
}
