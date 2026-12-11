import { pageMetadata } from '@/lib/seo/meta'
import { SiteShell } from '@/components/shell/SiteShell'
import { WalletPage } from '@/components/wallet/WalletPage'
import '@/components/wallet/shelf.css'
import '@/components/wallet/wallet.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Your wallet: your cards, your points, where they can go | PointsMax',
    description: 'Put the Indian credit cards you hold on the shelf, type the points on each, and see the miles and hotel points they become in every programme, within each bank’s limits. No account; it stays in this browser.',
    path: '/wallet',
  })
}

/** The wallet: the cards the reader holds as an object, their points, and what the points can become. */
export default function WalletRoute() {
  return (
    <SiteShell current="/wallet">
      <div className="pm-page wl">
        <div className="pm-pagehead">
          <h1 className="pm-display">Your wallet</h1>
          <p className="pm-lead">The cards you hold and the points on each, and what those points become in airline miles and hotel points. No account: it stays in this browser, and you can share it by link.</p>
        </div>
        <WalletPage />
      </div>
    </SiteShell>
  )
}
