'use client'

// Wallet actions with feedback: each one applies at once (no gate, nothing to
// sign up for), says so in a toast, and offers Undo. Use these from any page
// ("add to wallet" on a card page, a programme page, a guide).

import { showToast } from '@/components/ui/Toast'
import { getWalletStore } from './wallet-store'

export function addCardWithUndo(card: string, name: string): void {
  const store = getWalletStore()
  const before = store.getState()
  if (before.cards.some((c) => c.card === card)) {
    showToast({ text: `${name} is already in your wallet.`, link: { label: 'Open wallet', href: '/wallet' } })
    return
  }
  store.addCard(card)
  showToast({ text: `${name} added to your wallet.`, action: { label: 'Undo', onClick: () => store.set(before) }, link: { label: 'Open wallet', href: '/wallet' } })
}

export function removeCardWithUndo(card: string, name: string): void {
  const store = getWalletStore()
  const before = store.getState()
  store.removeCard(card)
  showToast({ text: `${name} removed from your wallet.`, action: { label: 'Undo', onClick: () => store.set(before) } })
}

export function addGoalWithUndo(programme: string, target: number, label: string): void {
  const store = getWalletStore()
  const before = store.getState()
  store.addGoal({ programme, target })
  showToast({ text: `Goal set: ${label}.`, action: { label: 'Undo', onClick: () => store.set(before) }, link: { label: 'Open wallet', href: '/wallet' } })
}
