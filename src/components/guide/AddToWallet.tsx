'use client'

import Link from 'next/link'
import { addCardWithUndo, removeCardWithUndo } from '@/lib/guide/store/actions'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { cn } from './cn'

/**
 * "Add to wallet" for a card page: applies at once, confirms in a toast with
 * Undo. Before hydration it reads "Add to wallet" (the server cannot know the
 * wallet); the label swaps inside a button of fixed width, so nothing shifts.
 */
export function AddToWallet({ card, name, className }: { card: string; name: string; className?: string }) {
  const { state, hydrated } = useWallet()
  const inWallet = hydrated && state.cards.some((c) => c.card === card)
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-3', className)}>
      <button
        type="button"
        aria-pressed={inWallet}
        onClick={() => (inWallet ? removeCardWithUndo(card, name) : addCardWithUndo(card, name))}
        className="inline-flex min-h-12 min-w-[12.5rem] items-center justify-center gap-2 rounded-full bg-fg px-6 text-[0.9375rem] font-semibold text-bg transition-transform duration-2 ease-pm active:scale-[0.97]"
      >
        <span aria-hidden>{inWallet ? '✓' : '+'}</span>
        {inWallet ? 'In your wallet' : 'Add to wallet'}
      </button>
      <Link href="/wallet" className="inline-flex min-h-11 items-center text-[0.875rem] font-semibold underline decoration-fg/30 underline-offset-4 hover:text-accent">Open wallet</Link>
    </span>
  )
}
