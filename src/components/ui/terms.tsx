import { exactTimeNote, timePill } from '@/lib/guide/calc/labels'

/**
 * How long a transfer takes, said once: the plain-language pill ("Arrives
 * within a day") and the bank's exact words only when they add something
 * ("Up to 1 working day"). The one way every page shows a transfer time.
 */
export function arrivalText(time: string | null | undefined): string {
  if (!time) return 'No transfer time published'
  const pill = timePill(time)
  const exact = exactTimeNote(time)
  if (!pill) return time
  return exact ? `${pill.text} (${exact.charAt(0).toLowerCase()}${exact.slice(1)})` : pill.text
}

export function ArrivalText({ time, className }: { time: string | null | undefined; className?: string }) {
  if (!time) return <span className={className}>No transfer time published</span>
  const pill = timePill(time)
  const exact = exactTimeNote(time)
  if (!pill) return <span className={className}>{time}</span>
  return (
    <span className={className}>
      <strong className="font-semibold">{pill.text}</strong>
      {exact ? <span className="pm-term-exact"> ({exact.charAt(0).toLowerCase()}{exact.slice(1)})</span> : null}
    </span>
  )
}
