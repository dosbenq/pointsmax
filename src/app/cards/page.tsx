import { CardsByBank } from '@/components/guide/Browse'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { PageIntro } from '@/components/guide/PageIntro'
import { Wrap } from '@/components/guide/ui'
import { GUIDE_IMAGES } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'Cards | PointsMax',
    description: 'Indian credit cards whose points transfer to airline and hotel programmes, with the rate and source for each.',
    path: '/cards',
    sample: getGuideModel().hasSample,
  })
}

export default function CardsIndexPage() {
  const model = getGuideModel()
  return (
    <GuideShell sample={model.hasSample} current="/cards">
      <PageIntro
        image={GUIDE_IMAGES['wing-above-clouds']}
        eyebrow="Cards"
        title="Find your card"
        intro="Pick the card you hold to see every airline and hotel programme its points can move to, the rate for each, and the bank page that says so."
      />
      <Wrap className="mt-14 md:mt-20">
        <CardsByBank model={model} />
      </Wrap>
    </GuideShell>
  )
}
