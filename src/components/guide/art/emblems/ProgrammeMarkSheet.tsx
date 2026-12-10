import { MARKS, FALLBACK_MARKS } from './marks.generated'
import { ProgrammeMark, type MarkTone } from './ProgrammeMark'

export interface ProgrammeMarkSheetProps {
  /** Surface to show the set on. Default 'paper'. */
  tone?: MarkTone
  /** Sizes to show for each mark, in px. Default [20, 32, 64, 96]. */
  sizes?: number[]
  /** Include the three fallback marks at the end. Default true. */
  fallbacks?: boolean
}

/** A contact sheet of every programme emblem at several sizes, with the programme's name. */
export function ProgrammeMarkSheet({ tone = 'paper', sizes = [20, 32, 64, 96], fallbacks = true }: ProgrammeMarkSheetProps) {
  const entries = Object.entries(MARKS).map(([slug, m]) => ({ slug, name: m.name, meta: m.alliance ? `${m.kind} · ${m.alliance}` : m.kind }))
  if (fallbacks) {
    for (const k of Object.keys(FALLBACK_MARKS)) entries.push({ slug: `__fallback-${k}`, name: `Fallback: ${k}`, meta: 'unknown slug' })
  }
  return (
    <div className="pma-sheet" data-tone={tone}>
      {entries.map((e) => {
        const kind = (e.slug.startsWith('__fallback-') ? e.slug.slice(11) : 'other') as 'airline' | 'hotel' | 'other'
        return (
          <figure key={e.slug} className="pma-sheet__item">
            <span className="pma-sheet__sizes">
              {sizes.map((s) => (
                <ProgrammeMark key={s} slug={e.slug} kind={kind} size={s} tone={tone} />
              ))}
            </span>
            <figcaption className="pma-sheet__name" style={{ gridColumn: '1 / -1' }}>
              {e.name}
              <span className="pma-sheet__meta">{e.meta}</span>
            </figcaption>
          </figure>
        )
      })}
    </div>
  )
}
