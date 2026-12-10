'use client'

import Link from 'next/link'
import { addCardWithUndo, removeCardWithUndo } from '@/lib/guide/store/actions'
import { getWalletStore, useWallet } from '@/lib/guide/store/wallet-store'
import { cn } from '../guide/cn'
import './wallet-button.css'

/**
 * "Add to wallet" / "In your wallet", the same everywhere: applies at once,
 * confirms in the one toast with Undo and "Open wallet", and the header's
 * wallet count ticks. A card already in the wallet is marked as such (a tick
 * and an outline) and the button removes it, again with Undo. Before
 * hydration it reads "Add to wallet" (the server cannot know the wallet); the
 * label swaps inside a box of fixed width, so nothing shifts. `balance` is
 * saved with the card when the reader typed their own (never an example).
 *
 * Sizes: `md` (hero and picks), `sm` (passes and rows), `tile` (a compact
 * chip on a card tile, "Wallet" / "In wallet").
 */
export function WalletButton({ card, name, balance, size = 'md', openLink = false, id, className }: {
  card: string
  name: string
  balance?: number | null
  size?: 'md' | 'sm' | 'tile'
  /** Adds an "Open wallet" link beside the button. */
  openLink?: boolean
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
  const [addText, inText] = size === 'tile' ? ['Wallet', 'In wallet'] : ['Add to wallet', 'In your wallet']
  const button = (
    <button
      id={id}
      type="button"
      aria-pressed={inWallet}
      aria-label={`${inWallet ? 'In your wallet' : 'Add to wallet'}: ${name}`}
      onClick={onClick}
      data-in={inWallet ? 'true' : 'false'}
      data-size={size}
      className={cn('pm-wbtn', openLink ? undefined : className)}
    >
      <span aria-hidden className="pm-wbtn__icon">{inWallet ? '✓' : '+'}</span>
      {/* Both labels share one cell, so the button is as wide as the longer one and never changes size. */}
      <span className="pm-wbtn__text">
        <span data-shown={inWallet ? undefined : ''}>{addText}</span>
        <span data-shown={inWallet ? '' : undefined}>{inText}</span>
      </span>
    </button>
  )
  if (!openLink) return button
  return (
    <span className={cn('pm-wbtn-group', className)}>
      {button}
      <Link href="/wallet" className="pm-wbtn-open">Open wallet</Link>
    </span>
  )
}
