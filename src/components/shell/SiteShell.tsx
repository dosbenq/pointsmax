import Link from 'next/link'
import type { ReactNode } from 'react'
import { PHOTO_LICENCE_URL } from '@/config/guide'
import { RATES_CHECKED } from '@/lib/guide/client-data'
import { formatDate } from '@/lib/guide/calc/format'
import { cn } from '../guide/cn'
import { ABOUT_NAV, MAIN_NAV, sectionOf } from './nav'
import { MenuCloser, WalletLink } from './WalletLink'
import { SiteSearch } from '../search/SiteSearch'
import './shell.css'

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('pm-wordmark', className)}>
      Points<span className="pm-wordmark__max">Max</span>
    </span>
  )
}

/**
 * The v2 header. Desktop: wordmark, the sections, and the Wallet with its
 * card count. Phone: wordmark, Wallet, and a Menu that opens a panel (a
 * native <details>, so it works before hydration). `surface` matches the
 * band under it: transparent over a Night hero, paper elsewhere.
 */
export function SiteHeader({ current, surface = 'paper' }: { current?: string; surface?: 'paper' | 'night' }) {
  const section = sectionOf(current)
  const links = MAIN_NAV.filter((n) => n.href !== '/wallet')
  return (
    <header className="pm-header" data-surface={surface}>
      <div className="pm-header__bar">
        <Link href="/" className="pm-header__home" aria-label="PointsMax home">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="pm-header__nav">
          <ul>
            {links.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={section === item.href ? 'page' : undefined} className="pm-nav-link">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="pm-header__actions">
          <SiteSearch />
          <WalletLink current={section === '/wallet'} />
          <details className="pm-menu" id="pm-menu">
            <summary className="pm-menu__button">
              <span className="pm-sr">Menu</span>
              <span aria-hidden className="pm-menu__icon"><span /><span /></span>
            </summary>
            <nav aria-label="Main" className="pm-menu__panel" data-surface="paper">
              <ul>
                {MAIN_NAV.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={section === item.href ? 'page' : undefined} className="pm-menu__link">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <ul className="pm-menu__about">
                {ABOUT_NAV.map((item) => (
                  <li key={item.href}><Link href={item.href} className="pm-menu__small">{item.label}</Link></li>
                ))}
              </ul>
            </nav>
          </details>
          <MenuCloser id="pm-menu" />
        </div>
      </div>
    </header>
  )
}

export function SiteFooter({ sample = false }: { sample?: boolean }) {
  return (
    <footer className={cn('pm-footer', sample && 'pb-11')} data-surface="night" data-dusk="">
      <div className="mx-auto grid max-w-page gap-12 px-gutter py-16 md:grid-cols-[1.5fr_1fr_1fr] md:py-20">
        <div className="max-w-sm">
          <Wordmark className="text-[1.75rem]" />
          <p className="mt-5 text-[0.9375rem] leading-relaxed text-fg-soft">
            What Indian credit card points become in airline and hotel programmes, within every cap. Independent: nothing here is sponsored, and there are no affiliate links.
          </p>
          <p className="mt-5 text-[0.8125rem] text-fg-muted">
            Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time> · <Link href="/how-we-check" className="underline decoration-fg/30 underline-offset-4 hover:text-fg">How we check</Link>
          </p>
        </div>
        <nav aria-label="Footer">
          <p className="pm-label">Explore</p>
          <ul className="mt-4 space-y-1">
            {MAIN_NAV.map((item) => (
              <li key={item.href}><Link href={item.href} className="inline-flex min-h-10 items-center text-[0.9375rem] text-fg-soft hover:text-fg">{item.label}</Link></li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="pm-label">About</p>
          <ul className="mt-4 space-y-1">
            {ABOUT_NAV.map((item) => (
              <li key={item.href}><Link href={item.href} className="inline-flex min-h-10 items-center text-[0.9375rem] text-fg-soft hover:text-fg">{item.label}</Link></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mx-auto max-w-page px-gutter">
        <div className="flex flex-col gap-2 border-t border-rule py-6 text-[0.8125rem] text-fg-muted sm:flex-row sm:justify-between">
          <p>© 2026 PointsMax</p>
          <p>
            Photography from Unsplash, <a href={PHOTO_LICENCE_URL} className="underline decoration-fg/30 underline-offset-4 hover:text-fg">free licence</a>
          </p>
        </div>
      </div>
    </footer>
  )
}

/** Shown on every page while any sample record is loaded. */
export function PreviewRibbon() {
  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-50 border-t border-[#E5B45A]/40 bg-pm-night/95 px-4 py-2.5 text-center text-[0.8125rem] font-semibold text-[#F4D28F] backdrop-blur">
      Layout preview: sample data, not yet verified
    </div>
  )
}

/**
 * The page frame: skip target, header, main, footer. `surface` is the
 * surface of the first band (so the header sits on it); pages build the
 * rest from <Surface> bands.
 */
export function SiteShell({ children, current, surface = 'paper', sample = false, endsWithBand = true }: {
  children: ReactNode
  /** The current path, for aria-current ("/cards/axis-atlas" marks Cards). */
  current?: string
  surface?: 'paper' | 'night'
  sample?: boolean
  /** False when the last band is plain paper and needs room above the footer. */
  endsWithBand?: boolean
}) {
  return (
    <div className="min-h-screen bg-bg font-text text-fg antialiased" data-surface="paper">
      <SiteHeader current={current} surface={surface} />
      <main id="main-content" tabIndex={-1} className={cn('outline-none', !endsWithBand && 'pb-section')}>{children}</main>
      <SiteFooter sample={sample} />
      {sample ? <PreviewRibbon /> : null}
    </div>
  )
}
