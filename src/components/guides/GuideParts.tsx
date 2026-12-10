import Link from 'next/link'
import type { CSSProperties } from 'react'
import { ProgrammeMark } from '@/components/guide/art/emblems/ProgrammeMark'
import { CardObject } from '@/components/ui/CardObject'
import { ExplainedLinkRow } from '@/components/ui/editorial'
import { Container, Surface } from '@/components/ui/Surface'
import { formatDate } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'
import { StatusChip } from '../changes/DateAware'
import type { Guide } from './content'
import './guides.css'

/**
 * A guide's objects on a stage: up to three cards fanned, nearest in front,
 * with programme emblems resting beside them. Decorative; the names are in the text.
 */
export function GuideScene({ guide, size = 'hero' }: { guide: Pick<Guide, 'stage' | 'emblems' | 'slug'>; size?: 'hero' | 'tile' }) {
  const cards = guide.stage.slice(0, 3).map((s) => data.card(s)!).filter(Boolean)
  const emblems = (guide.emblems ?? []).slice(0, size === 'hero' ? 4 : 3)
  return (
    <div className="pm-g-scene" data-size={size} data-count={cards.length} aria-hidden>
      <div className="pm-g-scene__cards">
        {cards.map((c, i) => (
          <div key={c.slug} className="pm-g-scene__card" style={{ '--i': i, '--n': cards.length } as CSSProperties}>
            <CardObject card={c} size="fill" tilt={size === 'hero' && i === 0} priority={size === 'hero' && i === 0} />
          </div>
        ))}
      </div>
      {emblems.length ? (
        <div className="pm-g-scene__emblems">
          {emblems.map((p, i) => (
            <span key={p} className="pm-g-scene__emblem" style={{ '--i': i } as CSSProperties}>
              <ProgrammeMark slug={p} size={size === 'hero' ? 52 : 34} kind={data.programme(p)?.kind} />
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** The top of a guide: Night, the title, the meta line, and the scene. */
export function GuideHero({ guide, buildDate }: { guide: Guide; buildDate: string }) {
  return (
    <Surface tone="night" pad="none" className="overflow-hidden">
      <Container className="grid items-center gap-10 pb-14 pt-8 md:grid-cols-[1.25fr_1fr] md:gap-14 md:pb-20 md:pt-12">
        <div>
          <nav aria-label="Breadcrumb" className="text-[0.8125rem] text-fg-muted">
            <Link href="/guides" className="inline-flex min-h-11 items-center hover:text-fg">← All guides</Link>
          </nav>
          <p className="mt-4 flex flex-wrap items-center gap-3">
            <span className="pm-label text-accent">{guide.eyebrow}</span>
            {guide.change ? <StatusChip effective={guide.change.effective} buildDate={buildDate} className="pm-chip-status" /> : null}
          </p>
          <h1 className="mt-4 max-w-[44rem] font-display text-g-h1 font-light text-fg [font-variation-settings:'opsz'_144]">{guide.title}</h1>
          <p className="mt-5 max-w-[38rem] text-g-lead text-fg-soft">{guide.dek}</p>
          <p className="mt-6 flex flex-wrap gap-x-2 gap-y-1 text-[0.8125rem] text-fg-muted">
            <span>By PointsMax</span><span aria-hidden>·</span>
            <span>Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time></span><span aria-hidden>·</span>
            <Link href="/how-we-check" className="underline decoration-rule-strong underline-offset-4 hover:text-fg">How we check</Link>
          </p>
        </div>
        <GuideScene guide={guide} />
      </Container>
    </Surface>
  )
}

/** "The short answer": the whole answer before any detail. */
export function ShortAnswer({ paragraphs }: { paragraphs: string[] }) {
  return (
    <section className="pm-g-short" aria-labelledby="short-h">
      <h2 id="short-h" className="pm-label">The short answer</h2>
      {paragraphs.map((p, i) => <p key={i} className={i === 0 ? 'pm-g-short__lead' : 'pm-g-short__more'}>{p}</p>)}
    </section>
  )
}

export function Prose({ paragraphs, className }: { paragraphs: string[]; className?: string }) {
  return <div className={className ? `pm-g-prose ${className}` : 'pm-g-prose'}>{paragraphs.map((p, i) => <p key={i}>{p}</p>)}</div>
}

export function Sections({ sections }: { sections: Guide['sections'] }) {
  if (!sections.length) return null
  return (
    <div className="pm-g-sections">
      {sections.map((s) => (
        <section key={s.heading} aria-label={s.heading}>
          <h2 className="pm-g-h2">{s.heading}</h2>
          <Prose paragraphs={s.body} />
        </section>
      ))}
    </div>
  )
}

/** Related guides, each with its one-line reason. */
export function RelatedGuides({ guide }: { guide: Guide }) {
  return (
    <Surface tone="paper-deep" pad="section" aria-label="Related guides">
      <Container narrow>
        <ExplainedLinkRow
          title="Read next"
          links={guide.related.map((r) => ({ href: `/guides/${r.slug}`, label: r.title, reason: r.reason }))}
        />
      </Container>
    </Surface>
  )
}
