import type { Metadata } from 'next'
import { GuideShell } from '@/components/guide/GuideShell'
import { ArrowLink, Eyebrow, Wrap } from '@/components/guide/ui'
import { getGuideModel } from '@/lib/guide/load'

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false },
}

export default function NotFound() {
  return (
    <GuideShell sample={getGuideModel().hasSample}>
      <Wrap narrow className="pt-16 md:pt-24">
        <Eyebrow>404</Eyebrow>
        <h1 className="mt-5 font-display text-g-h1 font-light text-g-ink [font-variation-settings:'opsz'_144]">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-6 font-text text-g-lead text-g-ink-soft">
          It may have moved when the site became a guide. Start from one of these instead.
        </p>
        <ul className="mt-8 flex flex-col gap-1 sm:flex-row sm:gap-8">
          <li><ArrowLink href="/">Home</ArrowLink></li>
          <li><ArrowLink href="/guides">Guides</ArrowLink></li>
          <li><ArrowLink href="/cards">Cards</ArrowLink></li>
          <li><ArrowLink href="/programs">Programmes</ArrowLink></li>
        </ul>
      </Wrap>
    </GuideShell>
  )
}
