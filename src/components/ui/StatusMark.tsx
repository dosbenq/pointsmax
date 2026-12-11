import { useId } from 'react'
import { TIER_TEXT } from '@/lib/guide/calc/format'
import type { Tier } from '@/lib/guide/calc'

function Glyph({ tier }: { tier: Exclude<Tier, 'confirmed'> }) {
  return tier === 'reported' ? (
    // An open, broken ring: seen by others, not printed by the bank.
    <svg viewBox="0 0 14 14" aria-hidden className="pm-status__glyph">
      <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.3 1.9" />
    </svg>
  ) : (
    // A ring struck through: we could not confirm it.
    <svg viewBox="0 0 14 14" aria-hidden className="pm-status__glyph">
      <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.4 10.6 10.6 3.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

/**
 * The quiet marker for a rate the bank does not confirm. Confirmed rates carry
 * no marker at all (the default is trust), so for "confirmed" this renders
 * nothing. The legend is a tooltip on hover and keyboard focus, and is in the
 * accessible name, so it never depends on hovering.
 */
export function StatusMark({ tier, compact = false, className }: { tier: Tier | null | undefined; compact?: boolean; className?: string }) {
  const id = useId()
  if (!tier || tier === 'confirmed') return null
  const t = TIER_TEXT[tier]
  return (
    <span className={['pm-status', className].filter(Boolean).join(' ')} data-tier={tier} tabIndex={compact ? undefined : 0} aria-describedby={id}>
      <Glyph tier={tier} />
      <span className={compact ? 'pm-sr' : undefined}>{t.label}</span>
      <span role="tooltip" id={id} className="pm-status__tip">{t.legend}</span>
    </span>
  )
}
