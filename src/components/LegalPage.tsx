import type { ReactNode } from 'react'
import { SiteShell } from '@/components/shell/SiteShell'
import { formatDate } from '@/lib/guide/calc/format'

/** A short plain-text page (privacy, terms, how we check), reached from the footer. */
export function LegalPage({ title, updated, intro, children }: { title: string; updated?: string; intro: ReactNode; children: ReactNode }) {
  return (
    <SiteShell>
      <article className="pm-page pm-prose">
        <div className="pm-pagehead">
          {updated ? <p className="pm-muted pm-prose__date">Last updated <time dateTime={updated}>{formatDate(updated)}</time></p> : null}
          <h1 className="pm-display">{title}</h1>
          <p className="pm-lead">{intro}</p>
        </div>
        {children}
      </article>
    </SiteShell>
  )
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="pm-prose__section">
      <h2 className="pm-h2">{title}</h2>
      {children}
    </section>
  )
}
