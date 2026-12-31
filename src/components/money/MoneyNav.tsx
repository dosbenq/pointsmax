'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { useHideAmounts } from './use-hidden'

export type MoneyPage = 'home' | 'portfolio' | 'spending' | 'travel' | 'worth' | 'calculators' | 'cards'

const PAGES: { id: MoneyPage; href: string; name: string; tool?: boolean }[] = [
  { id: 'home', href: '/money', name: 'Overview' },
  { id: 'spending', href: '/money/spending', name: 'Spending' },
  { id: 'travel', href: '/money/travel', name: 'Travel' },
  { id: 'portfolio', href: '/money/portfolio', name: 'Portfolio' },
  { id: 'worth', href: '/money/worth', name: 'Net worth' },
  { id: 'calculators', href: '/money/calculators', name: 'Calculators', tool: true },
  { id: 'cards', href: '/money/cards', name: 'Cards', tool: true },
]

/**
 * The way between the money pages, and the one switch that hides every amount.
 * It stays under the header while the page scrolls. The example stays the example.
 */
export function MoneyNav({ page, example, amounts = true }: { page: MoneyPage; example: boolean; /** There are amounts of the visitor's own to hide. */ amounts?: boolean }) {
  const [hidden, toggle] = useHideAmounts()
  const row = useRef<HTMLDivElement>(null)
  // On a phone the row is wider than the screen: the page being read is brought into it.
  useEffect(() => {
    const el = row.current
    const on = el?.querySelector<HTMLElement>('[aria-current]')
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2
  }, [page])
  return (
    <nav className="mo-nav" aria-label="Your money">
      <div className="mo-nav__row" ref={row}>
        {PAGES.map((p) => <Link key={p.id} href={`${p.href}${example ? '?example=1' : ''}`} data-tool={p.tool ? '' : undefined} aria-current={p.id === page ? 'page' : undefined}>{p.name}</Link>)}
      </div>
      {amounts ? (
        <button type="button" className="mo-eye" aria-pressed={hidden} onClick={toggle}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" />{hidden ? <path d="M4 20L20 4" /> : null}</svg>
          <span>Hide amounts</span>
        </button>
      ) : null}
    </nav>
  )
}
