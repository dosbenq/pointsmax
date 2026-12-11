'use client'

// The wallet store: cards, balances and the date mode. One module-level store
// shared by every island on the page, persisted to localStorage (defensively:
// private mode, full storage and bad JSON all fall back to memory), and read
// through useSyncExternalStore so the server render and the first client
// render agree (no hydration mismatch); saved state arrives on the next render.

import { useMemo, useSyncExternalStore } from 'react'
import { useHydrated } from '../../hooks/use-hydrated'
import { KNOWN_SLUGS } from './known-slugs'
import { STORAGE_KEY } from './wallet-keys'
import { decodeWallet, EMPTY_WALLET, MAX_CARDS, MAX_POINTS, migrateWallet, sanitizeWallet, SHARE_PARAM, type WalletState } from './wallet-state'

export { STORAGE_KEY }

type Listener = () => void

export interface WalletStore {
  getState(): WalletState
  subscribe(listener: Listener): () => void
  /** Replaces the whole state (sanitised). */
  set(next: WalletState | ((s: WalletState) => WalletState)): void
  addCard(card: string, balance?: number | null): void
  removeCard(card: string): void
  setBalance(card: string, balance: number | null): void
  setWhen(when: 'today' | string): void
  reset(): void
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function safeStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    const probe = '__pm_probe__'
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return window.localStorage
  } catch {
    return null
  }
}

/** Reads the saved wallet; anything unreadable gives the empty wallet. */
export function loadWallet(storage: StorageLike | null): WalletState {
  if (!storage) return EMPTY_WALLET
  try {
    const text = storage.getItem(STORAGE_KEY)
    if (!text) return EMPTY_WALLET
    return sanitizeWallet(migrateWallet(JSON.parse(text)), KNOWN_SLUGS)
  } catch {
    return EMPTY_WALLET
  }
}

/** A store over any storage (tests pass a fake; the site uses getWalletStore below). */
export function createWalletStore(storage: StorageLike | null, initial?: WalletState): WalletStore {
  let state = initial ?? loadWallet(storage)
  const listeners = new Set<Listener>()
  const emit = () => listeners.forEach((l) => l())
  const save = () => {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Full or blocked storage: keep the wallet in memory for this visit.
    }
  }
  const set: WalletStore['set'] = (next) => {
    const value = typeof next === 'function' ? next(state) : next
    const clean = sanitizeWallet(value, KNOWN_SLUGS)
    if (JSON.stringify(clean) === JSON.stringify(state)) return
    state = clean
    save()
    emit()
  }
  const clampBalance = (b: number | null | undefined) => (b === null || b === undefined || !Number.isFinite(b) ? null : Math.max(0, Math.min(MAX_POINTS, Math.floor(b))))
  return {
    getState: () => state,
    subscribe: (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    set,
    addCard: (card, balance = null) => set((s) => (s.cards.some((c) => c.card === card) || s.cards.length >= MAX_CARDS ? s : { ...s, cards: [...s.cards, { card, balance: clampBalance(balance) }] })),
    removeCard: (card) => set((s) => ({ ...s, cards: s.cards.filter((c) => c.card !== card) })),
    setBalance: (card, balance) => set((s) => ({ ...s, cards: s.cards.map((c) => (c.card === card ? { ...c, balance: clampBalance(balance) } : c)) })),
    setWhen: (when) => set((s) => ({ ...s, when })),
    reset: () => set(EMPTY_WALLET),
  }
}

let shared: WalletStore | null = null

/** The page's wallet store, created on first use in the browser. */
export function getWalletStore(): WalletStore {
  if (typeof window === 'undefined') return createWalletStore(null, EMPTY_WALLET)
  if (!shared) {
    shared = createWalletStore(safeStorage())
    // Another tab changed the wallet: follow it.
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY && shared) shared.set(loadWallet(safeStorage()))
    })
  }
  return shared
}

const serverSnapshot = () => EMPTY_WALLET

/**
 * The reader's own wallet. The server and the hydration render see the empty
 * wallet; the saved one follows right after (see prepaint.tsx for how the
 * page avoids a flash of the empty state).
 */
export function useWallet(): { state: WalletState; store: WalletStore; hydrated: boolean } {
  const store = getWalletStore()
  const state = useSyncExternalStore(store.subscribe, store.getState, serverSnapshot)
  const hydrated = useHydrated()
  return { state, store, hydrated }
}

/** The wallet in a query string (?w=...). Null when there is none or it is unreadable. */
export function readSharedWallet(search: string): WalletState | null {
  try {
    return decodeWallet(new URLSearchParams(search).get(SHARE_PARAM), KNOWN_SLUGS)
  } catch {
    return null
  }
}

/** The shared wallet from the URL, after hydration (null before, and when absent). `search` lets the caller re-read after it changes the URL. */
export function useSharedWallet(search: string): WalletState | null {
  return useMemo(() => (search ? readSharedWallet(search) : null), [search])
}
