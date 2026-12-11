'use client'

import { addCardWithUndo, removeCardWithUndo } from '@/lib/guide/store/actions'
import { useWallet } from '@/lib/guide/store/wallet-store'

/**
 * "Add to wallet" / "In your wallet", the same on every page: applies at
 * once and confirms in the toast with Undo and a link to the wallet. Pressed
 * again it removes the card, with Undo. Before hydration it reads "Add to
 * wallet"; both labels share one grid cell, so the width never changes.
 */
export function AddToWallet({ card, name, size = 'md', className }: { card: string; name: string; size?: 'md' | 'sm'; className?: string }) {
  const { state, hydrated } = useWallet()
  const held = hydrated && state.cards.some((c) => c.card === card)
  return (
    <button
      type="button"
      aria-pressed={held}
      aria-label={`${held ? 'In your wallet' : 'Add to wallet'}: ${name}`}
      onClick={() => (held ? removeCardWithUndo(card, name) : addCardWithUndo(card, name))}
      data-held={held ? 'true' : 'false'}
      className={['pm-add', size === 'sm' ? 'pm-add--sm' : '', className].filter(Boolean).join(' ')}
    >
      <span aria-hidden className="pm-add__icon">{held ? '✓' : '+'}</span>
      <span className="pm-add__text">
        <span data-shown={held ? undefined : ''}>Add to wallet</span>
        <span data-shown={held ? '' : undefined}>In your wallet</span>
      </span>
    </button>
  )
}
