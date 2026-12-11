// The map's small icons. The same two marks (been, want to go) are the
// toggles in the list, the buttons in the card, the badges on the map and the
// legend, so they read as one thing everywhere.

const base = { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: false } as const

export const BeenIcon = () => (
  <svg {...base}><path d="M3.5 8.4l2.9 2.9 6.1-6.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
export const WantIcon = () => (
  <svg {...base}><path d="M4.5 2.5h7v11l-3.5-2.6-3.5 2.6z" fill="var(--mp-fill, none)" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
)
export const PlusIcon = () => (
  <svg {...base}><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
)
export const MinusIcon = () => (
  <svg {...base}><path d="M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
)
export const HomeIcon = () => (
  <svg {...base}><circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="8" cy="8" r="1.9" fill="currentColor" /></svg>
)
export const CloseIcon = () => (
  <svg {...base}><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
)
export const LinkIcon = () => (
  <svg {...base}><path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.2-2.2a2.6 2.6 0 0 0-3.7-3.7l-.8.8M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.3 9a2.6 2.6 0 0 0 3.7 3.7l.8-.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
)

/** The legend's home symbol: ink disc, the mint point. */
export const HomeMark = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false"><circle cx="7" cy="7" r="5.5" fill="rgb(var(--pm-fg))" /><circle cx="7" cy="7" r="2" fill="rgb(var(--pm-brand-mint))" /></svg>
)
/** A place before reach is known: a plain ring. */
export const PlaceMark = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false"><circle cx="7" cy="7" r="3.8" fill="rgb(var(--pm-raised))" stroke="rgb(var(--pm-fg-soft))" strokeWidth="1.6" /></svg>
)

/** The reach symbol: the shape carries the state, colour only repeats it (as on the map). */
export const ReachMark = ({ reach, size = 14 }: { reach: 'in' | 'almost' | 'out' | 'none'; size?: number }) => {
  const c = size / 2
  const r = size * 0.36
  const jade = 'rgb(var(--pm-brand))'
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" focusable="false">
      {reach === 'in' ? <circle cx={c} cy={c} r={r} fill={jade} /> : null}
      {reach === 'almost' ? <><circle cx={c} cy={c} r={r - 0.75} fill="rgb(var(--pm-raised))" stroke={jade} strokeWidth="1.5" /><path d={`M${c - r + 0.75} ${c}a${r - 0.75} ${r - 0.75} 0 0 0 ${2 * (r - 0.75)} 0z`} fill={jade} /></> : null}
      {reach === 'out' ? <circle cx={c} cy={c} r={r * 0.72} fill="rgb(var(--pm-fg-muted))" /> : null}
      {reach === 'none' ? <circle cx={c} cy={c} r={r * 0.72} fill="rgb(var(--pm-raised))" stroke="rgb(var(--pm-field))" strokeWidth="1.25" /> : null}
    </svg>
  )
}
