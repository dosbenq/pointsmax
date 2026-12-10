'use client'

import { daysBetween, formatNumber, todayISO } from '@/lib/guide/calc/format'
import { useHydrated } from '@/lib/hooks/use-hydrated'

/**
 * Days until a date, from the reader's own clock (after hydration). The
 * prerendered page shows the count from the rates-checked date, so the slot
 * is filled and sized before JavaScript runs; it is corrected on hydration.
 */
export function Countdown({ to, asOf }: { to: string; asOf: string }) {
  const hydrated = useHydrated()
  const days = daysBetween(hydrated ? todayISO() : asOf, to)
  if (days <= 0) return <span className="pm-hcount"><span className="pm-hcount__n pm-num">0</span> <span className="pm-hcount__u">days: in effect</span></span>
  return (
    <span className="pm-hcount" aria-label={`${formatNumber(days)} ${days === 1 ? 'day' : 'days'} to go`}>
      <span className="pm-hcount__n pm-num">{formatNumber(days)}</span> <span className="pm-hcount__u">{days === 1 ? 'day to go' : 'days to go'}</span>
    </span>
  )
}
