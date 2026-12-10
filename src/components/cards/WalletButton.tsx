'use client'

import { addCardWithUndo, removeCardWithUndo } from '@/lib/guide/store/actions'
import { getWalletStore, useWallet } from '@/lib/guide/store/wallet-store'
import { cn } from '../guide/cn'

/**
 * "Add to wallet" / "In your wallet": applies at once, confirms in a toast
 * with Undo. Before hydration it reads "Add to wallet" (the server cannot
 * know the wallet); the label swaps inside a box of fixed width, so nothing
 * shifts. `balance` is saved with the card when the reader typed their own
 * (never the example balance).
 */
export function WalletButton({ card, name, balance, variant = 'solid', id, className }: {
  card: string
  name: string
  balance?: number | null
  variant?: 'solid' | 'tile'
  id?: string
  className?: string
}) {
  const { state, hydrated } = useWallet()
  const inWallet = hydrated && state.cards.some((c) => c.card === card)
  const onClick = () => {
    if (inWallet) return removeCardWithUndo(card, name)
    addCardWithUndo(card, name)
    if (balance && balance > 0) getWalletStore().setBalance(card, balance)
  }
  return (
    <button
      id={id}
      type="button"
      aria-pressed={inWallet}
      aria-label={variant === 'tile' ? `${inWallet ? 'In your wallet' : 'Add to wallet'}: ${name}` : undefined}
      onClick={onClick}
      data-in={inWallet ? 'true' : 'false'}
      className={cn(variant === 'solid' ? 'pmc-wbtn' : 'pmc-wbtn-tile', className)}
    >
      <span aria-hidden className="pmc-wbtn__icon">{inWallet ? '✓' : '+'}</span>
      <span className="pmc-wbtn__text">{variant === 'tile' ? (inWallet ? 'In wallet' : 'Wallet') : inWallet ? 'In your wallet' : 'Add to wallet'}</span>
    </button>
  )
}
