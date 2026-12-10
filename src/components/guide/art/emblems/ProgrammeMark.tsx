import { useId, type CSSProperties } from 'react'
import { FALLBACK_MARKS, MARKS, OUTLINES, type MarkSpec } from './marks.generated'
import '../art.css'

export type MarkTone = 'paper' | 'night'
export type MarkDetail = 'auto' | 'lo' | 'hi'

export interface ProgrammeMarkProps {
  /** Programme slug from src/data/guide/programs.json. Unknown slugs draw the fallback for `kind`. */
  slug: string
  /** Rendered size in CSS pixels (square). Default 32. Below 40 the bold small-size drawing is used. */
  size?: number
  /** The surface the mark sits on: sets the keyline colour. Default 'paper'. */
  tone?: MarkTone
  /** Kind of fallback mark when the slug has no emblem. Default 'other'. */
  kind?: 'airline' | 'hotel' | 'other'
  /** Force the small ('lo') or large ('hi') drawing. Default 'auto' (by size). */
  detail?: MarkDetail
  /**
   * Accessible name. Omit (default) when the programme's name is in adjacent text: the mark is
   * then decorative and aria-hidden. Pass `true` to use the programme's name, or a string.
   */
  label?: boolean | string
  className?: string
  style?: CSSProperties
}

/** Look up an emblem's spec, falling back by kind. Useful to tint UI around a mark. */
export function markSpec(slug: string, kind: 'airline' | 'hotel' | 'other' = 'other'): MarkSpec & { fallback: boolean } {
  const m = MARKS[slug]
  return m ? { ...m, fallback: false } : { ...FALLBACK_MARKS[kind], fallback: true }
}

/** Every slug that has its own emblem, in data order. */
export const MARK_SLUGS: string[] = Object.keys(MARKS)

/**
 * An original PointsMax emblem for a loyalty programme: a roundel with a tail fin (airlines)
 * or an arched tablet with a doorway (hotels), an abstract motif and a two-colour palette.
 * Never a real logo. Inline SVG, about 1 to 3 KB each; safe for view-transition-name via `style`.
 */
export function ProgrammeMark({ slug, size = 32, tone = 'paper', kind = 'other', detail = 'auto', label, className, style }: ProgrammeMarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const spec = markSpec(slug, kind)
  const useLo = detail === 'lo' || (detail === 'auto' && size < 40)
  const markup = (useLo ? spec.lo : spec.hi).replaceAll('__ID__', `pm${uid}`)
  const name = typeof label === 'string' ? label : label ? spec.name || slug : undefined
  return (
    <svg
      className={['pma-mark', className].filter(Boolean).join(' ')}
      data-tone={tone}
      data-kind={spec.kind}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role={name ? 'img' : undefined}
      aria-label={name}
      aria-hidden={name ? undefined : true}
      focusable="false"
      style={style}
    >
      <g dangerouslySetInnerHTML={{ __html: markup }} />
      <path className="pma-mark__keyline" d={OUTLINES[spec.kind]} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
