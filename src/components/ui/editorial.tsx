import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import type { Pill } from '@/lib/guide/calc'
import { cn } from '../guide/cn'
import './editorial.css'

/**
 * A stage for an object (a CardObject, an emblem): fixed height, the object
 * bottom-aligned on a surface line, light from the upper right. On hover (or
 * keyboard focus inside) the stage lifts about 6px and the object rises and
 * tilts about a degree while its contact shadow shrinks (CardObject's own
 * shadows respond to lift). Use as an index or guide tile; put the link on
 * the Stage (href) so the whole tile is one target.
 */
export function Stage({ children, caption, href, height = '9rem', accent, className }: {
  children: ReactNode
  caption?: ReactNode
  href?: string
  /** The object's stage height; objects sit on its bottom edge. */
  height?: string
  /** "R G B" (bankAccent / programmeAccent): tints the stage floor. */
  accent?: string
  className?: string
}) {
  const inner = (
    <>
      <div className="pm-stage__floor" style={{ height } as CSSProperties}>
        <div className="pm-stage__object">{children}</div>
      </div>
      {caption ? <div className="pm-stage__caption">{caption}</div> : null}
    </>
  )
  const style = accent ? ({ '--accent': accent } as CSSProperties) : undefined
  return href
    ? <Link href={href} className={cn('pm-stage pm-accent pm-co-host', className)} style={style}>{inner}</Link>
    : <div className={cn('pm-stage pm-accent', className)} style={style}>{inner}</div>
}

/**
 * A ranked pick: a tinted band with the rank disc and the job label
 * ("Best for Air India"), one hero number, a one-line italic verdict, a spec
 * sheet that folds on phones, and an action ("Add to wallet"). Pass the
 * object (a CardObject) as `media`.
 */
export function RankedPick({ rank, job, accent, title, subtitle, hero, verdict, specs, action, media, marker, id }: {
  rank: number
  job: string
  /** "R G B": the card's bank accent. */
  accent?: string
  title: ReactNode
  subtitle?: ReactNode
  /** The one number: <><NumberRoll .../> miles</>. */
  hero: ReactNode
  verdict: ReactNode
  /** Spec rows: [label, value]. */
  specs?: [ReactNode, ReactNode][]
  action?: ReactNode
  media?: ReactNode
  /** A StatusMark, shown in the band. */
  marker?: ReactNode
  id?: string
}) {
  return (
    <article id={id} className="pm-pick pm-accent scroll-mt-24" style={accent ? ({ '--accent': accent } as CSSProperties) : undefined}>
      <header className="pm-pick__band">
        <span className="pm-pick__rank">{rank}</span>
        <p className="pm-pick__job">{job}</p>
        {marker}
      </header>
      <div className="pm-pick__body">
        <div className="min-w-0">
          <h3 className="pm-pick__title">{title}</h3>
          {subtitle ? <p className="pm-pick__sub">{subtitle}</p> : null}
          <div className="pm-pick__hero">{hero}</div>
          <p className="pm-pick__verdict">{verdict}</p>
        </div>
        {media ? <div className="pm-pick__media">{media}</div> : null}
      </div>
      {specs && specs.length ? (
        <details className="pm-pick__specs" open>
          <summary>Terms</summary>
          <dl>
            {specs.map(([k, v], i) => (
              <div key={i}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </details>
      ) : null}
      {action ? <div className="pm-pick__action">{action}</div> : null}
    </article>
  )
}

/** Plain-language pills (from calc/labels), each with its tone shown by an icon as well as colour. */
export function Pills({ pills, className }: { pills: Pill[]; className?: string }) {
  return (
    <ul className={cn('pm-pills', className)}>
      {pills.map((p) => (
        <li key={p.text} data-tone={p.tone}>
          <span aria-hidden className="pm-pills__icon">{p.tone === 'good' ? '✓' : p.tone === 'caution' ? '!' : '•'}</span>
          {p.text}
        </li>
      ))}
    </ul>
  )
}

/**
 * A card's anatomy in human units: a few small meters (0..1) with their
 * plain-language pills, and one generated sentence. Exact numbers go in each
 * row's `detail`, never lost behind the words.
 */
export function AnatomyPanel({ title, sentence, rows, className }: {
  title: string
  /** One generated sentence (from the engine's facts). */
  sentence: ReactNode
  rows: { label: string; value: number | null; pills: Pill[]; detail?: ReactNode }[]
  className?: string
}) {
  return (
    <section className={cn('pm-anatomy', className)} aria-label={title}>
      <p className="pm-label">{title}</p>
      <p className="pm-anatomy__sentence">{sentence}</p>
      <dl className="pm-anatomy__rows">
        {rows.map((r) => (
          <div key={r.label} className="pm-anatomy__row">
            <dt>{r.label}</dt>
            <dd>
              {r.value !== null ? (
                <span className="pm-anatomy__meter" aria-hidden><span style={{ '--v': Math.max(0, Math.min(1, r.value)) } as CSSProperties} /></span>
              ) : null}
              <Pills pills={r.pills} />
              {r.detail ? <span className="pm-anatomy__detail">{r.detail}</span> : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** The distinct surface that states what every pick below is chasing: "80,000 KrisFlyer miles". */
/**
 * The one section header: a tracked eyebrow in the surface's accent, the
 * section title on the shared scale, an optional lead, and an optional
 * "see all" link that says where it goes. Every page's sections use it.
 */
export function SectionHead({ id, eyebrow, title, lead, action, as: Tag = 'h2', className }: {
  id?: string
  eyebrow?: ReactNode
  title: ReactNode
  lead?: ReactNode
  action?: { href: string; label: ReactNode }
  as?: 'h1' | 'h2'
  className?: string
}) {
  return (
    <div className={cn('pm-sechead', className)}>
      <div className="pm-sechead__text">
        {eyebrow ? <p className="pm-eyebrow">{eyebrow}</p> : null}
        <Tag id={id} className={Tag === 'h1' ? 'pm-display pm-sechead__title' : 'pm-h2 pm-sechead__title'}>{title}</Tag>
        {lead ? <p className="pm-lead pm-sechead__lead">{lead}</p> : null}
      </div>
      {action ? <Link href={action.href} className="pm-sechead__action">{action.label} <span aria-hidden>→</span></Link> : null}
    </div>
  )
}

/**
 * The Target block: one distinct surface that states what every result
 * below is chasing ("I need 50,000 Aeroplan miles"). A ticket-like strip with
 * the label (and an optional aside), then the emblem and title, the target
 * figure, a note, and the controls. Tinted by the programme's accent on both
 * surfaces. Used by programme pages and the "reach a programme" guides.
 */
export function TargetBlock({ label = 'The target', aside, title, titleId, media, target, note, children, accent, className }: {
  label?: string
  aside?: ReactNode
  title?: ReactNode
  titleId?: string
  media?: ReactNode
  target?: ReactNode
  note?: ReactNode
  children?: ReactNode
  accent?: string
  className?: string
}) {
  return (
    <section className={cn('pm-target pm-accent', className)} style={accent ? ({ '--accent': accent } as CSSProperties) : undefined} aria-label={title ? undefined : label} aria-labelledby={title && titleId ? titleId : undefined}>
      <div className="pm-target__strip">
        <span className="pm-label pm-target__label">{label}</span>
        {aside ? <span className="pm-target__aside">{aside}</span> : null}
      </div>
      <div className="pm-target__body">
        {title ? (
          <div className="pm-target__head">
            {media ? <span className="pm-target__media">{media}</span> : null}
            <h2 id={titleId} className="pm-target__title">{title}</h2>
          </div>
        ) : null}
        {target ? <div className="pm-target__value">{target}</div> : null}
        {note ? <p className="pm-target__note">{note}</p> : null}
        {children}
      </div>
    </section>
  )
}

/** Links that each say why they are here: "Axis Atlas: also reaches KrisFlyer, at a better rate". */
export function ExplainedLinkRow({ title, links, className }: { title?: string; links: { href: string; label: ReactNode; reason: ReactNode; media?: ReactNode }[]; className?: string }) {
  return (
    <nav className={cn('pm-explained', className)} aria-label={title}>
      {title ? <p className="pm-label">{title}</p> : null}
      <ul>
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="pm-explained__link pm-co-host">
              {l.media ? <span className="pm-explained__media">{l.media}</span> : null}
              <span className="min-w-0">
                <span className="pm-explained__label">{l.label}</span>
                <span className="pm-explained__reason">{l.reason}</span>
              </span>
              <span aria-hidden className="pm-explained__arrow">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** A wall of things to pick from, grouped (programme emblems by alliance, cards by bank), each group in its accent. */
export function Wall({ groups, className }: { groups: { id: string; title: string; accent?: string; items: { href: string; label: string; media: ReactNode; note?: ReactNode }[] }[]; className?: string }) {
  return (
    <div className={cn('pm-wall', className)}>
      {groups.map((g) => (
        <section key={g.id} className="pm-wall__group pm-accent" aria-labelledby={`wall-${g.id}`} style={g.accent ? ({ '--accent': g.accent } as CSSProperties) : undefined}>
          <h3 id={`wall-${g.id}`} className="pm-wall__title">{g.title} <span>{g.items.length}</span></h3>
          <ul>
            {g.items.map((it) => (
              <li key={it.href}>
                <Link href={it.href} className="pm-wall__item pm-co-host">
                  <span className="pm-wall__media">{it.media}</span>
                  <span className="pm-wall__label">{it.label}</span>
                  {it.note ? <span className="pm-wall__note">{it.note}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** Rows of stat tiles that auto-fit: tiles with nothing to say are left out (pass null), and the rest fill the row. */
export function StatRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('pm-stat-row', className)}>{children}</div>
}
