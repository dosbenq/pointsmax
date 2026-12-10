import Link from 'next/link'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { ArrowLink } from '@/components/guide/ui'
import { Container } from '@/components/ui/Surface'

export const dynamic = 'force-static'

export function generateMetadata() {
  return { ...guideMetadata({ title: 'Compare cards | PointsMax', description: 'Two or three Indian credit cards side by side, programme by programme.', path: '/compare', sample: false }), robots: { index: false, follow: true } }
}

/** Holding layout: the compare feature agent replaces this page. */
export default function ComparePage() {
  return (
    <GuideShell sample={false} current="/compare">
      <Container narrow className="pt-12 md:pt-20">
        <p className="pm-label">Compare</p>
        <h1 className="mt-5 font-display text-g-h1 font-light text-fg [font-variation-settings:'opsz'_144]">Cards side by side</h1>
        <p className="mt-6 text-g-lead text-fg-soft">
          Comparing two or three cards programme by programme is coming soon. For now, each <Link href="/cards" className="underline decoration-accent underline-offset-4">card page</Link> lists every programme the card reaches, best rate first, and each <Link href="/programs" className="underline decoration-accent underline-offset-4">programme page</Link> ranks every card that gets there.
        </p>
        <div className="mt-8 flex flex-wrap gap-x-8"><ArrowLink href="/cards">Cards</ArrowLink><ArrowLink href="/programs">Programmes</ArrowLink></div>
      </Container>
    </GuideShell>
  )
}
