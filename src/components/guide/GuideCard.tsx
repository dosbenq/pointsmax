import Link from 'next/link'
import { GuideScene } from '@/components/guides/GuideParts'
import { BRAND_ACCENT, accentStyle, bankAccent } from '@/lib/guide/accents'
import { data } from '@/lib/guide/client-data'
import type { Guide } from '@/lib/guide/types'
import { cn } from './cn'

/** The cards and programmes a guide is about, for its staged scene. */
function sceneOf(guide: Guide) {
  const stage = [...new Set(guide.picks.map((p) => p.card.slug))].filter((s) => data.card(s)).slice(0, 3)
  const emblems = [...new Set(guide.picks.map((p) => p.transfer.programSlug))].filter((s) => data.programme(s)).slice(0, 3)
  return { slug: guide.slug, stage, emblems }
}

/**
 * A guide teaser, staged: the guide's cards fanned on a tinted stage with its
 * programme emblems, lifting on hover. Same props as before, so card,
 * programme and home pages keep working. `feature` is the large lead, `row`
 * a compact list item, `grid` the default tile.
 */
export function GuideCard({ guide, variant = 'grid', className }: { guide: Guide; variant?: 'feature' | 'grid' | 'row'; priority?: boolean; className?: string }) {
  const scene = sceneOf(guide)
  const first = data.card(scene.stage[0] ?? '')
  const style = accentStyle(first ? bankAccent(first.bank) : BRAND_ACCENT)
  if (variant === 'row') {
    return (
      <Link href={`/guides/${guide.slug}`} className={cn('pm-g-tile pm-g-tile--row pm-accent', className)} style={style}>
        <div className="pm-g-tile__stage"><GuideScene guide={scene} size="tile" /></div>
        <div className="pm-g-tile__body">
          <p className="pm-g-tile__eyebrow">{guide.category}</p>
          <h3 className="pm-g-tile__title">{guide.title}</h3>
          <p className="pm-g-tile__dek hidden sm:block">{guide.dek}</p>
        </div>
      </Link>
    )
  }
  return (
    <Link href={`/guides/${guide.slug}`} className={cn('pm-g-tile pm-accent', variant === 'feature' && 'pm-g-feature', className)} style={style}>
      <div className="pm-g-tile__stage"><GuideScene guide={scene} size={variant === 'feature' ? 'hero' : 'tile'} /></div>
      <div className="pm-g-tile__body">
        <p className="pm-g-tile__eyebrow">{guide.category}</p>
        <h3 className="pm-g-tile__title">{guide.title}</h3>
        <p className="pm-g-tile__dek">{guide.dek}</p>
        <p className="pm-g-tile__go">Read the guide <span aria-hidden>→</span></p>
      </div>
    </Link>
  )
}
