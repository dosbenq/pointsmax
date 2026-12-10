import type { ReactNode } from 'react'
import { GuideShell } from '@/components/guide/GuideShell'
import { Eyebrow, Wrap } from '@/components/guide/ui'
import { getGuideModel } from '@/lib/guide/load'
import { formatDate } from '@/lib/guide/model'

/** A plain-text page (privacy, terms) in the guide's design. */
export function LegalPage({ title, updated, intro, children }: { title: string; updated: string; intro: ReactNode; children: ReactNode }) {
  return (
    <GuideShell sample={getGuideModel().hasSample}>
      <Wrap narrow className="pt-12 md:pt-20">
        <Eyebrow>Last updated {formatDate(updated)}</Eyebrow>
        <h1 className="mt-5 font-display text-g-h1 font-light text-g-ink [font-variation-settings:'opsz'_144]">{title}</h1>
        <p className="mt-6 font-text text-g-lead text-g-ink-soft">{intro}</p>
        <div className="mt-12 space-y-10 border-t border-g-rule pt-10">{children}</div>
      </Wrap>
    </GuideShell>
  )
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-g-h3 text-g-ink">{title}</h2>
      <div className="mt-3 space-y-4 font-text text-g-body text-g-ink-soft [&_a]:text-g-ink [&_a]:underline [&_a]:decoration-g-accent [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
        {children}
      </div>
    </section>
  )
}
