'use client'

import { useWallet } from '@/lib/guide/store/wallet-store'
import { cn } from '../guide/cn'

/**
 * A small "In your wallet" tick for a card on a wall or a list, shown after
 * hydration when the reader's wallet holds the card. Positioned over the
 * card's stage (absolute), so it never moves anything.
 */
export function InWalletMark({ card, className }: { card: string; className?: string }) {
  const { state, hydrated } = useWallet()
  if (!hydrated || !state.cards.some((c) => c.card === card)) return null
  return (
    <span className={cn('pm-inwallet', className)}>
      <span aria-hidden>✓</span> In your wallet
    </span>
  )
}
