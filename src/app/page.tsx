import { pageMetadata } from '@/lib/seo/meta'
import { SiteShell } from '@/components/shell/SiteShell'
import { WalletHome } from '@/components/wallet/Home'
import '@/components/wallet/home.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'PointsMax: see where your card points can go',
    description: 'Add the Indian credit cards you hold and your points. See the miles they become in every airline and hotel programme, within each bank’s limits. No account; it stays in your browser.',
    path: '/',
  })
}

/** The wallet is the home page: a headline, one sentence, then the reader's cards and what their points become. */
export default function HomePage() {
  return (
    <SiteShell current="/">
      <div className="pm-page wl">
        <div className="pm-pagehead">
          <h1 className="pm-display">See where your card points can go.</h1>
          <p className="pm-lead">
            Add the cards you hold and your points. We show the miles they become in every airline and hotel programme, within each bank’s limits. No account; it stays in this browser.
          </p>
        </div>
        <WalletHome />
      </div>
    </SiteShell>
  )
}
