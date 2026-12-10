'use client'

import { addCardWithUndo, removeCardWithUndo } from '@/lib/guide/store/actions'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { cn } from '../guide/cn'

/**
 * A compact "Add to wallet" for a result row or pass. Before hydration it
 * reads "Add to wallet"; the label swaps inside a fixed width, so nothing
 * shifts. Applies at once, with Undo in a toast.
 */
export function WalletToggle({ card, name, className }: { card: string; name: string; className?: string }) {
  const { state, hydrated } = useWallet()
  const inWallet = hydrated && state.cards.some((c) => c.card === card)
  return (
    <button
      type="button"
      aria-pressed={inWallet}
      aria-label={inWallet ? `${name} is in your wallet; remove it` : `Add ${name} to your wallet`}
      onClick={() => (inWallet ? removeCardWithUndo(card, name) : addCardWithUndo(card, name))}
      className={cn('pp-wbtn', className)}
      data-on={inWallet ? 'true' : undefined}
    >
      <span aria-hidden className="pp-wbtn__icon">{inWallet ? '✓' : '+'}</span>
      <span>{inWallet ? 'In your wallet' : 'Add to wallet'}</span>
    </button>
  )
}
