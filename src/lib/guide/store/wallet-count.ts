'use client'

// How many cards the saved wallet holds, read straight from localStorage so
// the site header can show it on every page without loading the data bundle
// or the store. The store announces saves with WALLET_EVENT; other tabs with
// the storage event.

import { useSyncExternalStore } from 'react'

import { STORAGE_KEY, WALLET_EVENT } from './wallet-keys'

export { STORAGE_KEY, WALLET_EVENT }

function read(): number {
  try {
    const text = window.localStorage.getItem(STORAGE_KEY)
    if (!text) return 0
    const cards = (JSON.parse(text) as { cards?: unknown }).cards
    return Array.isArray(cards) ? Math.min(cards.length, 99) : 0
  } catch {
    return 0
  }
}

function subscribe(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb()
  }
  window.addEventListener(WALLET_EVENT, cb)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(WALLET_EVENT, cb)
    window.removeEventListener('storage', onStorage)
  }
}

/** Cards in the saved wallet: 0 on the server and during hydration. */
export function useWalletCount(): number {
  return useSyncExternalStore(subscribe, read, () => 0)
}
