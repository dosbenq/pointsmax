import { guideMetadata } from '@/components/guide/meta'
import { CompareTool } from '@/components/compare/CompareTool'
import { startingPairs } from '@/components/compare/facts'
import { SiteShell } from '@/components/shell/SiteShell'
import { Container, Surface } from '@/components/ui/Surface'
import { formatDate } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS, RATES_CHECKED } from '@/lib/guide/client-data'
import Link from 'next/link'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'Compare cards side by side | PointsMax',
    description: 'Two or three Indian credit cards side by side, programme by programme: the rate, what a balance becomes within each cap, and what the cards reach together.',
    path: '/compare',
    sample: false,
  })
}

export default function ComparePage() {
  const pairs = startingPairs(data)
  const example = pairs[0]?.cards ?? [data.cards[0].slug, data.cards[1].slug]
  return (
    <SiteShell current="/compare" surface="night">
      <Surface tone="night" pad="none" className="cx-hero" aria-labelledby="cx-title">
        <Container>
          <p className="pm-label">Compare</p>
          <h1 id="cx-title" className="cx-hero__title">Cards side by side</h1>
          <p className="cx-hero__intro">Pick two or three cards. One balance drives every side; each programme shows what it becomes within the caps, and which card lands more where they differ.</p>
        </Container>
      </Surface>
      {/* A shared link names its own cards: keep the example pair out of sight until they replace it, so nothing jumps. */}
      <script dangerouslySetInnerHTML={{ __html: "if(/[?&]cards=/.test(location.search))document.documentElement.dataset.comparePending='1'" }} />
      <CompareTool example={[...example]} pairs={pairs} defaultPoints={EXAMPLE_POINTS} />
      <Surface tone="paper" pad="tight">
        <Container>
          <p className="text-[0.8125rem] text-fg-muted">Rates checked {formatDate(RATES_CHECKED)} · <Link href="/how-we-check" className="underline underline-offset-4">How we check</Link></p>
        </Container>
      </Surface>
    </SiteShell>
  )
}
