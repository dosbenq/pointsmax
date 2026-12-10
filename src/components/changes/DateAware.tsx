'use client'

import { FlipBoard } from '@/components/guide/art/board/FlipTile'
import { daysBetween, formatDate, formatNumber } from '@/lib/guide/calc/format'
import { DaysChip, useToday } from '@/components/ui/ChangeDate'
import { changeStatus } from '../guides/changes'

export { DateText, useToday } from '@/components/ui/ChangeDate'

/** The change-date chip, as every page shows it (see DaysChip). */
export function StatusChip({ effective, buildDate, className }: { effective: string; buildDate: string; className?: string }) {
  return <DaysChip effective={effective} buildDate={buildDate} className={className} />
}

/**
 * The departures-board countdown to the next change: days as split-flap
 * tiles, reserved at a fixed width so the swap after hydration moves nothing.
 */
export function Countdown({ effective, buildDate, label }: { effective: string; buildDate: string; label: string }) {
  const today = useToday(buildDate)
  const days = Math.max(0, daysBetween(today, effective))
  const status = changeStatus(effective, today)
  return (
    <div className="pm-countdown" data-status={status}>
      <p className="pm-label pm-countdown__label">{status === 'ahead' ? 'Next change in' : status === 'today' ? 'Changes today' : 'In effect since'}</p>
      {status === 'ahead' ? (
        <div className="pm-countdown__board">
          <FlipBoard text={String(days)} length={Math.max(2, String(days).length)} size={64} tone="night" label={`${formatNumber(days)} days`} />
          <span className="pm-countdown__unit" aria-hidden>{days === 1 ? 'day' : 'days'}</span>
        </div>
      ) : (
        <p className="pm-countdown__date">{formatDate(effective)}</p>
      )}
      <p className="pm-countdown__what">{label} <span className="pm-countdown__on">{status === 'ahead' ? 'on' : 'since'} {formatDate(effective)}</span></p>
    </div>
  )
}
