'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useWalletCount } from '@/lib/guide/store/wallet-count'
import { cn } from '../guide/cn'

/** The Wallet link with its card count. The count slot is always there, so it never shifts the header. */
export function WalletLink({ current, className }: { current: boolean; className?: string }) {
  const count = useWalletCount()
  // Tick only when a card is added on this page view, not when the saved count first appears.
  const seen = useRef<number | null>(null)
  const [ticks, setTicks] = useState(0)
  useEffect(() => {
    if (seen.current !== null && count > seen.current) setTicks((t) => t + 1)
    if (seen.current !== null || count > 0) seen.current = count
    else seen.current = 0
  }, [count])
  return (
    <Link href="/wallet" aria-current={current ? 'page' : undefined} className={cn('pm-nav-wallet', className)} aria-label={count > 0 ? `Wallet, ${count} ${count === 1 ? 'card' : 'cards'}` : 'Wallet'}>
      <svg aria-hidden viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="2.5" y="5" width="15" height="11" rx="2.2" />
        <path d="M2.5 8.2h15M13.2 12h1.6" strokeLinecap="round" />
      </svg>
      <span className="pm-nav-wallet__label">Wallet</span>
      <span key={ticks} aria-hidden className="pm-nav-wallet__count" data-tick={ticks > 0 ? 'true' : undefined} data-empty={count === 0 ? 'true' : 'false'}>{count > 0 ? count : ''}</span>
    </Link>
  )
}

/** Closes the phone menu (<details>) after a navigation or on Escape. */
export function MenuCloser({ id }: { id: string }) {
  const pathname = usePathname()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = document.getElementById(id) as HTMLDetailsElement | null
    if (el) el.open = false
  }, [pathname, id])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.getElementById(id) as HTMLDetailsElement | null
      if (e.key === 'Escape' && el?.open) {
        el.open = false
        el.querySelector('summary')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id])
  return null
}
