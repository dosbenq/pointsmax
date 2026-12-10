'use client'

import { changeStatus, daysBetween, formatDate, formatNumber, todayISO } from '@/lib/guide/calc/format'
import { useHydrated } from '@/lib/hooks/use-hydrated'
import { RATES_CHECKED } from '@/lib/guide/client-data'
import { cn } from '../guide/cn'
import './change-date.css'

export { changeStatus, type ChangeStatus } from '@/lib/guide/calc/format'

/**
 * Today's date as the page should read it: the build date (the rates-checked
 * date by default) on the server and during hydration, so both render the same
 * frame, and the reader's own date after. A page built before a change and read
 * after it says "in effect" by itself, with no rebuild and no layout shift.
 */
export function useToday(buildDate: string = RATES_CHECKED): string {
  const hydrated = useHydrated()
  return hydrated ? todayISO() : buildDate
}

/** Text that depends on whether a date has come: `ahead` before it, `past` on and after it. */
export function DateText({ effective, buildDate, ahead, past }: { effective: string; buildDate?: string; ahead: string; past: string }) {
  const today = useToday(buildDate)
  return <>{changeStatus(effective, today) === 'ahead' ? ahead : past}</>
}

/** "In 22 days", "Tomorrow", "From today", "In effect". */
export function daysChipText(effective: string, today: string): string {
  const status = changeStatus(effective, today)
  const days = daysBetween(today, effective)
  return status === 'ahead' ? (days === 1 ? 'Tomorrow' : `In ${formatNumber(days)} days`) : status === 'today' ? 'From today' : 'In effect'
}

/**
 * The one way an announced change's timing is shown everywhere: a small chip
 * ("In 22 days"), in the surface's accent, muted once the date has passed.
 */
export function DaysChip({ effective, buildDate, className }: { effective: string; buildDate?: string; className?: string }) {
  const today = useToday(buildDate)
  return <span className={cn('pm-daychip', className)} data-status={changeStatus(effective, today)}>{daysChipText(effective, today)}</span>
}

/**
 * An announced change as a line: the label, the date, and the chip.
 * "ANNOUNCED CHANGE · 1 Jan 2027 · In 22 days".
 */
export function ChangeWhen({ effective, label = 'Announced change', buildDate, className }: { effective: string; label?: string; buildDate?: string; className?: string }) {
  return (
    <p className={cn('pm-changewhen', className)}>
      <span className="pm-eyebrow">{label}</span>
      <time dateTime={effective} className="pm-changewhen__date">{formatDate(effective)}</time>
      <DaysChip effective={effective} buildDate={buildDate} />
    </p>
  )
}
