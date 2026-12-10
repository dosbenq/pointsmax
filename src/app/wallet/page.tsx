import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { WalletPagePrepaint } from '@/components/wallet/Prepaint'
import { WalletApp } from '@/components/wallet/WalletApp'
import { RATES_CHECKED } from '@/lib/guide/client-data'
import { walletMaterials } from '@/components/guide/art/wallet/materials'

export const dynamic = 'force-static'

export function generateMetadata() {
  const meta = guideMetadata({
    title: 'Your wallet | PointsMax',
    description: 'Put the Indian credit cards you hold in one wallet and see every airline and hotel programme they reach together, within every cap. Kept in your browser, shareable by link.',
    path: '/wallet',
    sample: false,
  })
  return { ...meta, openGraph: { ...meta.openGraph, images: [{ url: walletMaterials['tan-leather'].poster, width: 1200, height: 630, alt: 'Credit cards held in a tan leather wallet' }] } }
}

/**
 * The wallet. Static: the server renders a complete example wallet (labelled
 * as one); the reader's own wallet, or a shared one from ?w=, replaces it
 * after hydration in a frame sized before first paint (see Prepaint.tsx).
 */
export default function WalletPage() {
  return (
    <GuideShell sample={false} current="/wallet" endsWithBand>
      <WalletPagePrepaint />
      <WalletApp buildDate={RATES_CHECKED} />
    </GuideShell>
  )
}
