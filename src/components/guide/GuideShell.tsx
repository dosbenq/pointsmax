import Link from 'next/link'
import type { ReactNode } from 'react'
import { PHOTO_LICENCE_URL } from '@/config/guide'
import { cn } from './cn'
import { displayFont, textFont } from './fonts'
import { Wrap } from './ui'

export const GUIDE_NAV = [
  { href: '/guides', label: 'Guides' },
  { href: '/cards', label: 'Cards' },
  { href: '/programs', label: 'Programmes' },
  { href: '/#how-we-check', label: 'How we check' },
] as const

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-display text-[1.625rem] leading-none tracking-[-0.02em] text-g-ink [font-variation-settings:"opsz"_72]', className)}>
      Points<span className="italic text-g-accent">Max</span>
    </span>
  )
}

export function SiteHeader({ current }: { current?: string }) {
  return (
    <header className="border-b border-g-rule bg-g-paper">
      <Wrap className="flex h-16 items-center justify-between gap-6 md:h-[4.5rem]">
        <Link href="/" className="flex min-h-11 items-center gap-3" aria-label="PointsMax home">
          <Wordmark />
          <span className="hidden border-l border-g-rule-strong pl-3 font-text text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-g-ink-muted sm:inline">
            India
          </span>
        </Link>
        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-8">
            {GUIDE_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={current === item.href ? 'page' : undefined}
                  className="inline-flex min-h-11 items-center font-text text-[0.9375rem] text-g-ink-soft transition-colors hover:text-g-ink aria-[current=page]:text-g-ink aria-[current=page]:underline aria-[current=page]:decoration-g-accent aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-[10px]"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/in" className="hidden min-h-11 items-center rounded-full border border-g-ink px-4 font-text text-sm font-semibold text-g-ink transition-colors hover:bg-g-ink hover:text-g-paper lg:inline-flex">
          Search tool
        </Link>
      </Wrap>
      {/* Phone: the same links as a row under the wordmark, no menu to open. */}
      <nav aria-label="Main" className="border-t border-g-rule md:hidden">
        <ul className="mx-auto flex max-w-[1280px] justify-between px-5 sm:px-8">
          {GUIDE_NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current === item.href ? 'page' : undefined}
                className="inline-flex min-h-11 items-center font-text text-[0.875rem] text-g-ink-soft aria-[current=page]:font-semibold aria-[current=page]:text-g-ink"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}

export function SiteFooter({ sample = false }: { sample?: boolean }) {
  return (
    <footer className={cn('bg-g-ink text-g-paper', sample && 'pb-11')}>
      <Wrap className="grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr] md:py-20">
        <div className="max-w-sm">
          <Wordmark className="text-g-paper [&>span]:text-[#E9A17F]" />
          <p className="mt-5 font-text text-g-small text-g-paper/70">
            An independent guide to what Indian credit card points can book. Every transfer is checked on the bank&apos;s own
            page and dated. Nothing here is sponsored, and there are no affiliate links.
          </p>
        </div>
        <nav aria-label="Footer">
          <p className="font-text text-g-eyebrow font-semibold uppercase text-g-paper/50">Read</p>
          <ul className="mt-4 space-y-1">
            {GUIDE_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="inline-flex min-h-10 items-center font-text text-[0.9375rem] text-g-paper/85 hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="font-text text-g-eyebrow font-semibold uppercase text-g-paper/50">More</p>
          <ul className="mt-4 space-y-1">
            <li><Link href="/in" className="inline-flex min-h-10 items-center font-text text-[0.9375rem] text-g-paper/85 hover:text-white">Search tool</Link></li>
            <li><Link href="/in/privacy" className="inline-flex min-h-10 items-center font-text text-[0.9375rem] text-g-paper/85 hover:text-white">Privacy</Link></li>
            <li><Link href="/in/terms" className="inline-flex min-h-10 items-center font-text text-[0.9375rem] text-g-paper/85 hover:text-white">Terms</Link></li>
          </ul>
        </div>
      </Wrap>
      <Wrap>
        <div className="flex flex-col gap-2 border-t border-white/10 py-6 font-text text-[0.8125rem] text-g-paper/55 sm:flex-row sm:justify-between">
          <p>© 2026 PointsMax</p>
          <p>
            Photography from Unsplash,{' '}
            <a href={PHOTO_LICENCE_URL} className="underline decoration-white/30 underline-offset-4 hover:text-white">
              free licence
            </a>
          </p>
        </div>
      </Wrap>
    </footer>
  )
}

/** Shown on every page while any sample record is loaded. Goes away when the data is all real. */
export function PreviewRibbon() {
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[#E5B45A]/40 bg-g-ink/95 px-4 py-2.5 text-center font-text text-[0.8125rem] font-semibold text-[#F4D28F] backdrop-blur"
    >
      <span aria-hidden className="mr-2 inline-block h-2 w-2 rounded-full bg-[#E5B45A] align-middle" />
      Layout preview: sample data, not yet verified
    </div>
  )
}

export function GuideShell({
  children,
  sample,
  current,
  endsWithBand = false,
}: {
  children: ReactNode
  sample: boolean
  current?: string
  /** True when the page's last section is a full-width band that should sit on the footer. */
  endsWithBand?: boolean
}) {
  return (
    <div
      className={cn(
        displayFont.variable,
        textFont.variable,
        'min-h-screen bg-g-paper font-text text-g-ink antialiased selection:bg-g-accent-soft',
      )}
    >
      <SiteHeader current={current} />
      <main id="main-content" className={endsWithBand ? undefined : 'pb-24 md:pb-32'}>{children}</main>
      <SiteFooter sample={sample} />
      {sample ? <PreviewRibbon /> : null}
    </div>
  )
}
