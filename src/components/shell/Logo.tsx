import { LOGO } from './logo-geometry'

/**
 * The PointsMax logo: the Route P mark (a stem that rises, a bowl that swings
 * round like a route, and a separate point that closes it) and the wordmark
 * (Instrument Sans SemiBold, outlined; the dot of the i is the same point).
 * Files for use elsewhere: public/brand/. Rules: docs/DESIGN.md.
 *
 * tone "brand": jade mark, ink letters (the default, on light surfaces);
 * "mono": everything in currentColor; "reversed": white on dark, mint point.
 */
export function Logo({ variant = 'full', tone = 'brand', className, title = 'PointsMax' }: {
  variant?: 'full' | 'mark'
  tone?: 'brand' | 'mono' | 'reversed'
  className?: string
  /** Accessible name; pass null when a parent already names it. */
  title?: string | null
}) {
  const mark = tone === 'brand' ? 'var(--pm-logo-mark, rgb(var(--pm-brand)))' : tone === 'reversed' ? '#FFFFFF' : 'currentColor'
  const point = tone === 'reversed' ? 'var(--pm-logo-point-reversed, #6FDDAF)' : mark
  const text = tone === 'reversed' ? '#FFFFFF' : tone === 'mono' ? 'currentColor' : 'var(--pm-logo-text, rgb(var(--pm-fg)))'
  const [cx, cy, r] = LOGO.markDot
  const markG = (
    <>
      <path d={LOGO.markPath} fill="none" stroke={mark} strokeWidth={LOGO.markStroke} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={r} fill={point} />
    </>
  )
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true as const }
  if (variant === 'mark') {
    return (
      <svg viewBox="0 0 32 32" className={['pm-logo pm-logo--mark', className].filter(Boolean).join(' ')} {...a11y} focusable="false">
        {markG}
      </svg>
    )
  }
  const [wx, wy, wr] = LOGO.wordDot
  return (
    <svg viewBox={LOGO.viewBox.join(' ')} className={['pm-logo', className].filter(Boolean).join(' ')} {...a11y} focusable="false">
      <g transform={LOGO.markTransform}>{markG}</g>
      <g transform={`translate(${LOGO.wordX} 0)`}>
        <path d={LOGO.wordPath} fill={text} />
        <circle cx={wx} cy={wy} r={wr} fill={point} />
      </g>
    </svg>
  )
}
