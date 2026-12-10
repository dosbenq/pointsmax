import { bankEntries } from '@/components/guide/Browse'
import { CardFinder } from '@/components/guide/CardFinder'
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
    description: 'Indian credit cards whose points transfer to airline and hotel programmes, grouped by bank, with the rate and caps for each transfer.',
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
        intro="Pick the card you hold to see every airline and hotel programme its points move to, the rate for each, and what your points become within the caps."
      />
      <Wrap className="mt-12 md:mt-16">
        <CardFinder banks={bankEntries()} />
      </Wrap>
    </GuideShell>
  )
}
