import Link from 'next/link'
import type { ReactNode } from 'react'
import { RATES_CHECKED } from '@/lib/guide/client-data'
import { formatDate } from '@/lib/guide/calc/format'
import { Logo } from './Logo'
import { SearchIcon } from './icons'
import { MobileMenu } from './MobileMenu'
import { FOOTER_NAV, MAIN_NAV, sectionOf } from './nav'
import './shell.css'

type NavItem = { href: string; label: string }

/** The search entry, if nav.ts has one (href "/search"); the header draws it as a control, not a link among links. */
const isSearch = (item: NavItem) => item.href === '/search' || item.href.startsWith('/search?')

/**
 * The header: the logo (home, the wallet), the sections from nav.ts, and the
 * search control when nav.ts lists one. Room for six sections and search at
 * desktop widths; below 64rem the sections fold into a menu sheet and search
 * stays one tap away.
 */
export function SiteHeader({ current, nav = MAIN_NAV }: { current?: string; /** The sections; nav.ts unless a preview passes its own. */ nav?: readonly NavItem[] }) {
  const section = sectionOf(current)
  const items = nav.filter((i) => !isSearch(i))
  const search = nav.find(isSearch) ?? null
  return (
    <header className="pm-header" data-few={items.length <= 3 ? '' : undefined}>
      <div className="pm-header__bar">
        <Link href="/" className="pm-header__home" aria-label="PointsMax, your wallet" aria-current={current === '/' ? 'page' : undefined}>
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
          {search ? (
            <Link href={search.href} className="pm-searchbtn" aria-current={current?.startsWith('/search') ? 'page' : undefined}>
              <SearchIcon />
              <span className="pm-searchbtn__label">{search.label}</span>
            </Link>
          ) : null}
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
          <Link href="/" className="pm-footer__home" aria-label="PointsMax, your wallet">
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
