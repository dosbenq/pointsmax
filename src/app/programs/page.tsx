import { programEntry } from '@/components/guide/Browse'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { PageIntro } from '@/components/guide/PageIntro'
import { ProgramFinder } from '@/components/guide/ProgramFinder'
import { Wrap } from '@/components/guide/ui'
import { GUIDE_IMAGES } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'
import { data } from '@/lib/guide/client-data'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'Airline and hotel programmes | PointsMax',
    description: 'Airline and hotel programmes that Indian credit card points transfer to, and which cards reach each one.',
    path: '/programs',
    sample: getGuideModel().hasSample,
  })
}

export default function ProgramsIndexPage() {
  const model = getGuideModel()
  return (
    <GuideShell sample={model.hasSample} current="/programs">
      <PageIntro
        image={GUIDE_IMAGES['traveller-silhouette']}
        eyebrow="Programmes"
        title="Where your points can land"
        intro="The airline and hotel programmes Indian card points move to. Open one to see every card that reaches it, best rate first, and how many points a target takes."
      />
      <Wrap className="mt-12 md:mt-16">
        <ProgramFinder programs={data.programmes.map(programEntry)} />
      </Wrap>
    </GuideShell>
  )
}
