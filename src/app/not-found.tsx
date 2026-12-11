import type { Metadata } from 'next'
import Link from 'next/link'
import { SiteShell } from '@/components/shell/SiteShell'

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false },
}

export default function NotFound() {
  return (
    <SiteShell>
      <div className="pm-page pm-pagehead">
        <p className="pm-eyebrow" style={{ marginBottom: '0.75rem' }}>Error 404</p>
        <h1 className="pm-display">We couldn&apos;t find that page</h1>
        <p className="pm-lead" style={{ marginTop: '0.85rem' }}>The site is smaller now. Start from your wallet, a card or a programme.</p>
        <ul className="pm-chips" style={{ marginTop: '1.75rem' }}>
          <li><Link href="/wallet" className="pm-btn">Your wallet</Link></li>
          <li><Link href="/cards" className="pm-btn pm-btn--quiet">Cards</Link></li>
          <li><Link href="/programs" className="pm-btn pm-btn--quiet">Programmes</Link></li>
        </ul>
      </div>
    </SiteShell>
  )
}
