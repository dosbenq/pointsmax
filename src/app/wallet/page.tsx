import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { Container } from '@/components/ui/Surface'
import { todayISO } from '@/lib/guide/calc/format'
import { WalletHolding } from './WalletHolding'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'Your wallet | PointsMax',
    description: 'Put your Indian credit cards in one wallet and see every airline and hotel programme they reach together, within every cap. Kept in your browser, shareable by link.',
    path: '/wallet',
    sample: false,
  })
}

/** Minimal real wallet (the wallet feature agent replaces it). */
export default function WalletPage() {
  return (
    <GuideShell sample={false} current="/wallet">
      <Container className="pt-10 md:pt-16">
        <p className="pm-label">Wallet</p>
        <h1 className="mt-4 font-display text-g-h1 font-light text-fg [font-variation-settings:'opsz'_144]">Your cards, read together</h1>
        <p className="mt-5 max-w-[38rem] text-g-lead text-fg-soft">Every programme your cards reach between them, within each card&apos;s caps. Kept only in this browser; share it with a link.</p>
        <div className="mt-12"><WalletHolding today={todayISO()} /></div>
      </Container>
    </GuideShell>
  )
}
