import { useId } from 'react'
import { TIER_TEXT } from '@/lib/guide/calc/format'
import type { Tier } from '@/lib/guide/calc'

function Glyph() {
  // A ring struck through: we could not confirm it.
  return (
    <svg viewBox="0 0 14 14" aria-hidden className="pm-status__glyph">
      <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.4 10.6 10.6 3.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

/**
 * The quiet marker for a route we could not confirm. Confirmed rates carry no
 * marker at all, and neither do reported ones: where a bank does not publish a
 * rate we use the rate card holders and tracker sites report, and say so once
 * on /how-we-check. The tier stays in the data (ordering, the rating); only
 * "unconfirmed" is drawn, and those routes show no figures. The legend is a
 * tooltip on hover and keyboard focus, and is in the accessible name, so it
 * never depends on hovering.
 */
export function StatusMark({ tier, compact = false, className }: { tier: Tier | null | undefined; compact?: boolean; className?: string }) {
  const id = useId()
  if (tier !== 'unconfirmed') return null
  const t = TIER_TEXT[tier]
  return (
    <span className={['pm-status', className].filter(Boolean).join(' ')} data-tier={tier} tabIndex={compact ? undefined : 0} aria-describedby={id}>
      <Glyph />
      <span className={compact ? 'pm-sr' : undefined}>{t.label}</span>
      <span role="tooltip" id={id} className="pm-status__tip">{t.legend}</span>
    </span>
  )
}
