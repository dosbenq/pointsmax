import Link from 'next/link'
import type { ReactNode } from 'react'
import { RATES_CHECKED } from '@/lib/guide/client-data'
import { formatDate } from '@/lib/guide/calc/format'
import { FOOTER_NAV, MAIN_NAV, sectionOf } from './nav'
import './shell.css'

function Wordmark() {
  return (
    <span className="pm-wordmark">
      Points<span className="pm-wordmark__max">Max</span>
    </span>
  )
}

/** The header: the wordmark (home, the wallet), then Cards and Programmes. Nothing else. */
export function SiteHeader({ current }: { current?: string }) {
  const section = sectionOf(current)
  return (
    <header className="pm-header">
      <div className="pm-header__bar">
        <Link href="/" className="pm-header__home" aria-label="PointsMax, your wallet" aria-current={current === '/' ? 'page' : undefined}>
          <Wordmark />
        </Link>
        <nav aria-label="Main">
          <ul className="pm-header__nav">
            {MAIN_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={section === item.href ? 'page' : undefined} className="pm-navlink">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="pm-footer">
      <div className="pm-footer__bar">
        <p>
          Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time>. Independent: no sponsors, no affiliate links.
        </p>
        <nav aria-label="Footer">
          <ul className="pm-footer__links">
            {FOOTER_NAV.map((item) => (
              <li key={item.href}><Link href={item.href}>{item.label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}

/** The page frame: header, main (the skip link's target), footer. */
export function SiteShell({ children, current }: { children: ReactNode; current?: string }) {
  return (
    <div className="pm-shell">
      <SiteHeader current={current} />
      <main id="main-content" tabIndex={-1} className="pm-main">{children}</main>
      <SiteFooter />
    </div>
  )
}
