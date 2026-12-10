import type { CSSProperties } from 'react'
import './spots.css'

export type SpotName = 'empty-wallet' | 'no-matches' | 'nothing-changing' | 'not-found' | 'error'
export type SpotTone = 'paper' | 'night'

export interface SpotProps {
  name: SpotName
  /** Width in px (height is 3/4 of it). Default 160. */
  size?: number
  /** Surface. Default 'paper'. */
  tone?: SpotTone
  /** Accessible name; omit when the message beside it says the same (decorative). */
  label?: string
  className?: string
  style?: CSSProperties
}

// Drawn on a 160 x 120 grid with the icon grammar scaled up: 1.5 hairlines (non-scaling), round
// caps, one accent colour, dashed flight arcs, the emblem arch, card proportions 1.586.
const ART: Record<SpotName, string> = {
  // An open wallet with an empty pocket and a ghost card rising into it along a dashed arc.
  'empty-wallet':
    '<path class="f" d="M30 64h100a6 6 0 0 1 6 6v32a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6V70a6 6 0 0 1 6-6Z"/>' +
    '<path d="M30 64h100a6 6 0 0 1 6 6v32a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6V70a6 6 0 0 1 6-6ZM80 64v44"/>' +
    '<path class="s" d="M30 72h44M86 72h44" stroke-dasharray="1.5 3"/>' +
    '<path d="M34 84h36M90 84h36"/>' +
    '<rect class="a d" x="92" y="20" width="38" height="24" rx="3" transform="rotate(-8 111 32)"/>' +
    '<path class="a" d="M50 56C58 30 76 20 88 24" stroke-dasharray=".1 5"/>' +
    '<circle class="af" cx="50" cy="57" r="2.2"/>',
  // A flight arc that leaves and finds no destination: an empty ring with a question of air.
  'no-matches':
    '<path class="s" d="M20 100h120" stroke-dasharray="1.5 4"/>' +
    '<circle class="af" cx="34" cy="92" r="3"/>' +
    '<path class="a" d="M34 92C52 40 96 28 122 44" stroke-dasharray=".1 5"/>' +
    '<circle class="f" cx="126" cy="50" r="9"/><circle cx="126" cy="50" r="9" stroke-dasharray="2 3"/>' +
    '<path class="a" d="M84 33.5l7-1.6-2.4 6.4M78 30l4.2 3.6" />' +
    '<path d="M62 70h36M68 78h24" class="s"/>',
  // A calendar page with a calm horizon and a low sun: nothing announced.
  'nothing-changing':
    '<rect class="f" x="40" y="22" width="80" height="80" rx="7"/>' +
    '<rect x="40" y="22" width="80" height="80" rx="7"/><path d="M40 40h80M60 14v14M100 14v14"/>' +
    '<path class="a" d="M66 80a14 14 0 0 1 28 0"/>' +
    '<path d="M52 80h56"/><path class="s" d="M60 88h40M68 95h24"/>',
  // A holding pattern: an aircraft circling an empty gate.
  'not-found':
    '<path class="f" d="M64 104V72a16 16 0 0 1 32 0v32Z"/><path d="M48 104h64M64 104V72a16 16 0 0 1 32 0v32"/>' +
    '<ellipse class="a" cx="80" cy="40" rx="54" ry="18" stroke-dasharray=".1 5"/>' +
    '<g class="spot-plane"><path class="af" d="M7 0c0-.6-.5-.9-1.2-.9H2.3L-1.7-6.4h-1.4L-.9-.9h-2.9l-1.4-1.9h-1.1l.7 2.8-.7 2.8h1.1L-3.8.9H-.9l-2.2 5.5h1.4l4-5.5h3.5C6.5.9 7 .6 7 0Z"/></g>' +
    '<path class="s" d="M74 84h12"/>',
  // A row of split-flap tiles, one stuck askew mid-flip.
  error:
    '<rect class="f" x="26" y="40" width="24" height="36" rx="3"/><rect x="26" y="40" width="24" height="36" rx="3"/><path d="M26 58h24"/>' +
    '<rect class="f" x="56" y="40" width="24" height="36" rx="3"/><rect x="56" y="40" width="24" height="36" rx="3"/><path d="M56 58h24"/>' +
    '<rect class="f" x="110" y="40" width="24" height="36" rx="3"/><rect x="110" y="40" width="24" height="36" rx="3"/><path d="M110 58h24"/>' +
    '<g transform="rotate(14 98 58)"><rect class="f" x="86" y="40" width="24" height="36" rx="3"/><rect class="a" x="86" y="40" width="24" height="36" rx="3"/><path class="a" d="M86 58h24"/></g>' +
    '<path class="a" d="M100 28l3-6M108 32l6-3M92 27l-1-6"/>' +
    '<path class="s" d="M20 92h120" stroke-dasharray="1.5 4"/>',
}

/**
 * Small spot illustrations for empty, loading and error states, in the icon and flight-path
 * language: hairlines, one accent, a dashed arc. 160 x 120. Decorative unless `label` is given.
 */
export function Spot({ name, size = 160, tone = 'paper', label, className, style }: SpotProps) {
  return (
    <svg
      className={['pma-spot', className].filter(Boolean).join(' ')}
      data-tone={tone}
      data-name={name}
      width={size}
      height={(size * 3) / 4}
      viewBox="0 0 160 120"
      fill="none"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      style={style}
      dangerouslySetInnerHTML={{ __html: ART[name] }}
    />
  )
}

export const SPOT_NAMES = Object.keys(ART) as SpotName[]

/** A shimmering placeholder block. Use several for a skeleton; set width and height by style or class. */
export function Skeleton({ tone = 'paper', radius = 8, className, style }: { tone?: SpotTone; radius?: number; className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={['pma-skel', className].filter(Boolean).join(' ')} data-tone={tone} style={{ borderRadius: radius, ...style }} />
}
