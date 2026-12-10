import { guideMetadata } from '@/components/guide/meta'
import { SiteShell } from '@/components/shell/SiteShell'
import { Container, Surface } from '@/components/ui/Surface'
import { Instrument } from '@/components/home/Instrument'
import { ChangingSoon, EntryWalls, GuideStages, HowWeCheckStrip } from '@/components/home/HomeSections'
import { WalletInvite } from '@/components/home/WalletInvite'
import { getGuideModel } from '@/lib/guide/load'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'PointsMax: what Indian credit card points can become',
    description: 'See what your Indian credit card points become in airline and hotel programmes, within every cap and shared allowance, today and after announced changes.',
    path: '/',
    sample: false,
  })
}

/**
 * Home: the instrument first (on Night, under the dusk sky), then a short
 * page on Paper that routes into the wallet, the changes, the cards, the
 * programmes and the guides.
 */
export default function HomePage() {
  const { guides } = getGuideModel()
  return (
    <SiteShell current="/" surface="night" endsWithBand={false}>
      <div data-surface="night">
        <Instrument title="What your card points can become, within every cap" />
      </div>
      <Surface tone="paper" aria-label="The wallet and the rest of PointsMax" className="pm-home-paper">
        <Container className="pm-hpage">
          <WalletInvite />
          <ChangingSoon />
          <EntryWalls />
          <GuideStages guides={guides} />
          <HowWeCheckStrip />
        </Container>
      </Surface>
    </SiteShell>
  )
}
