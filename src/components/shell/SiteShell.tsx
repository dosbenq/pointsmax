import Link from 'next/link'
import type { ReactNode } from 'react'
import { RATES_CHECKED } from '@/lib/guide/client-data'
import { formatDate } from '@/lib/guide/calc/format'
import { SearchTrigger } from '@/components/search/SearchTrigger'
import { NEWS } from '@/components/news/data'
import { buildFeed } from '@/components/news/model'
import { data } from '@/lib/guide/client-data'
import { Logo } from './Logo'
import { MobileMenu } from './MobileMenu'
import { FOOTER_NAV, MAIN_NAV, sectionOf } from './nav'
import './shell.css'

type NavItem = { href: string; label: string }

/** News headlines for the search (no sources: data.ts strips them). */
const SEARCH_NEWS = buildFeed(data, NEWS).map((f) => ({ id: f.id, headline: f.headline, date: f.date, cards: f.cards }))

/**
 * The header: the logo (home), the sections from nav.ts and the
 * search control. Below 64rem the sections fold into a menu sheet and search
 * stays one tap away.
 */
export function SiteHeader({ current, nav = MAIN_NAV }: { current?: string; /** The sections; nav.ts unless a preview passes its own. */ nav?: readonly NavItem[] }) {
  const section = sectionOf(current)
  const items = nav
  return (
    <header className="pm-header" data-few={items.length <= 3 ? '' : undefined}>
      <div className="pm-header__bar">
        <Link href="/" className="pm-header__home" aria-label="PointsMax, home" aria-current={current === '/' ? 'page' : undefined}>
          <Logo className="pm-header__logo" title={null} />
        </Link>
        <nav aria-label="Main" className="pm-header__navwrap">
          <ul className="pm-header__nav">
            {items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={section === item.href ? 'page' : undefined} className="pm-navlink">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="pm-header__end">
          <SearchTrigger news={SEARCH_NEWS} />
          {items.length > 3 ? <MobileMenu items={items} current={section ?? null} /> : null}
        </div>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="pm-footer">
      <div className="pm-footer__bar">
        <div className="pm-footer__brand">
          <Link href="/" className="pm-footer__home" aria-label="PointsMax, home">
            <Logo className="pm-footer__logo" title={null} />
          </Link>
          <p className="pm-footer__line">
            Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time>. Independent: no sponsors, no affiliate links.
          </p>
        </div>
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
