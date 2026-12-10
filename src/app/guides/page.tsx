import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { PageIntro } from '@/components/guide/PageIntro'
import { Wrap } from '@/components/guide/ui'
import { GUIDE_IMAGES } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'Guides | PointsMax',
    description: 'Guides to what Indian credit card points can book, each answering one question with ranked, sourced picks.',
    path: '/guides',
    sample: getGuideModel().hasSample,
  })
}

export default function GuidesIndexPage() {
  const model = getGuideModel()
  const [lead, ...rest] = model.guides
  return (
    <GuideShell sample={model.hasSample} current="/guides">
      <PageIntro
        image={GUIDE_IMAGES['airport-lounge']}
        eyebrow="Guides"
        title="One question, one answer"
        intro="Each guide ranks the cards that answer it, shows what one lakh points becomes, and links the bank page behind every number."
      />
      <Wrap className="mt-12 md:mt-16">
        {lead ? <GuideCard guide={lead} variant="feature" priority /> : <p className="font-text text-g-body text-g-ink-soft">No guides yet.</p>}
        {rest.length > 0 ? (
          <ul className="mt-16 divide-y divide-g-rule border-y border-g-rule">
            {rest.map((g) => <li key={g.slug}><GuideCard guide={g} variant="row" /></li>)}
          </ul>
        ) : null}
      </Wrap>
    </GuideShell>
  )
}
