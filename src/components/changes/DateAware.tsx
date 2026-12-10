'use client'

import { FlipBoard } from '@/components/guide/art/board/FlipTile'
import { daysBetween, formatDate, formatNumber, todayISO } from '@/lib/guide/calc/format'
import { useHydrated } from '@/lib/hooks/use-hydrated'
import { changeStatus, type ChangeStatus } from '../guides/changes'

/**
 * Today's date as the page should read it: the build date on the server and
 * during hydration (so both render the same frame), the reader's own date after.
 * A page built before a change and read after it therefore says "changed on"
 * by itself, with no rebuild.
 */
export function useToday(buildDate: string): string {
  const hydrated = useHydrated()
  return hydrated ? todayISO() : buildDate
}

/** Text that depends on whether a date has come: `ahead` before it, `past` on and after it. */
export function DateText({ effective, buildDate, ahead, past }: { effective: string; buildDate: string; ahead: string; past: string }) {
  const today = useToday(buildDate)
  return <>{changeStatus(effective, today) === 'ahead' ? ahead : past}</>
}

/** A status chip: "In 22 days", "Today", "In effect". */
export function StatusChip({ effective, buildDate, className }: { effective: string; buildDate: string; className?: string }) {
  const today = useToday(buildDate)
  const status: ChangeStatus = changeStatus(effective, today)
  const days = daysBetween(today, effective)
  const text = status === 'ahead' ? (days === 1 ? 'Tomorrow' : `In ${formatNumber(days)} days`) : status === 'today' ? 'From today' : 'In effect'
  return <span className={className} data-status={status}>{text}</span>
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
