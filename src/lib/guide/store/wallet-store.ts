'use client'

// The wallet store: cards, balances, date mode, material, goals and the card
// in hand. One module-level store shared by every island on the page,
// persisted to localStorage (defensively: private mode, full storage and bad
// JSON all fall back to memory), mirrored to the URL on request, and read
// through useSyncExternalStore so the server render and the first client
// render agree (no hydration mismatch); saved state arrives on the next render.

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { useHydrated } from '../../hooks/use-hydrated'
import { data } from '../client-data'
import type { Goal } from '../calc/wallet'
import {
  decodeWallet, EMPTY_WALLET, encodeWallet, MAX_CARDS, MAX_GOALS, MAX_POINTS, migrateWallet, sanitizeWallet, SHARE_PARAM,
  type WalletMaterial, type WalletState,
} from './wallet-state'

export { STORAGE_KEY, WALLET_EVENT } from './wallet-count'
import { STORAGE_KEY, WALLET_EVENT } from './wallet-count'

type Listener = () => void

export interface WalletStore {
  getState(): WalletState
  subscribe(listener: Listener): () => void
  /** Replaces the whole state (sanitised). */
  set(next: WalletState | ((s: WalletState) => WalletState)): void
  addCard(card: string, balance?: number | null): void
  removeCard(card: string): void
  setBalance(card: string, balance: number | null): void
  /** Moves the card at `from` to `to` (indexes in the current order). */
  moveCard(from: number, to: number): void
  setWhen(when: 'today' | string): void
  setMaterial(material: WalletMaterial): void
  setActive(card: string | null): void
  addGoal(goal: Goal): void
  updateGoal(index: number, goal: Goal): void
  removeGoal(index: number): void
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
    return sanitizeWallet(migrateWallet(JSON.parse(text)), data)
  } catch {
    return EMPTY_WALLET
  }
}

/** A store over any storage (tests pass a fake; the site uses walletStore below). */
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
    // Light listeners (the header's card count) follow without loading the data.
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(WALLET_EVENT))
  }
  const set: WalletStore['set'] = (next) => {
    const value = typeof next === 'function' ? next(state) : next
    const clean = sanitizeWallet(value, data)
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
    removeCard: (card) => set((s) => ({ ...s, cards: s.cards.filter((c) => c.card !== card), active: s.active === card ? null : s.active })),
    setBalance: (card, balance) => set((s) => ({ ...s, cards: s.cards.map((c) => (c.card === card ? { ...c, balance: clampBalance(balance) } : c)) })),
    moveCard: (from, to) => set((s) => {
      if (from === to || from < 0 || from >= s.cards.length) return s
      const cards = [...s.cards]
      const [moved] = cards.splice(from, 1)
      cards.splice(Math.max(0, Math.min(cards.length, to)), 0, moved)
      return { ...s, cards }
    }),
    setWhen: (when) => set((s) => ({ ...s, when })),
    setMaterial: (material) => set((s) => ({ ...s, material })),
    setActive: (active) => set((s) => ({ ...s, active })),
    addGoal: (goal) => set((s) => (s.goals.length >= MAX_GOALS ? s : { ...s, goals: [...s.goals, goal] })),
    updateGoal: (i, goal) => set((s) => ({ ...s, goals: s.goals.map((g, j) => (j === i ? goal : g)) })),
    removeGoal: (i) => set((s) => ({ ...s, goals: s.goals.filter((_, j) => j !== i) })),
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
 * wallet; the saved one follows right after. Render a stable frame (fixed
 * heights, an example wallet while `hydrated` is false) so nothing shifts.
 */
export function useWallet(): { state: WalletState; store: WalletStore; hydrated: boolean } {
  const store = getWalletStore()
  const state = useSyncExternalStore(store.subscribe, store.getState, serverSnapshot)
  const hydrated = useHydrated()
  return { state, store, hydrated }
}

/**
 * The reader's wallet, or `example` when they have none. The server and the
 * hydration render always use the example (so the page is complete, static
 * and indexable); a saved wallet replaces it right after. Render both through
 * the same component, in a frame whose size does not depend on which one it
 * is, and mark example-only text with class "pm-example-only" (hidden before
 * paint for readers with a saved wallet; see WalletPrepaint).
 */
export function useWalletOrExample(example: WalletState): { state: WalletState; isExample: boolean; hydrated: boolean; store: WalletStore } {
  const { state, store, hydrated } = useWallet()
  const own = hydrated && (state.cards.length > 0 || state.goals.length > 0)
  return { state: own ? state : example, isExample: !own, hydrated, store }
}

/** The part of the wallet a component needs; re-renders only when it changes. */
export function useWalletSelector<T>(select: (s: WalletState) => T): T {
  const store = getWalletStore()
  return useSyncExternalStore(store.subscribe, () => select(store.getState()), () => select(EMPTY_WALLET))
}

export { useHydrated }

/** The wallet in the current URL (?w=...), for the read-only shared view. Null when there is none or it is unreadable. */
export function readSharedWallet(search: string): WalletState | null {
  try {
    return decodeWallet(new URLSearchParams(search).get(SHARE_PARAM), data)
  } catch {
    return null
  }
}

/** The shared wallet from the URL, after hydration (null before, and when absent). */
export function useSharedWallet(): WalletState | null {
  const hydrated = useHydrated()
  const search = hydrated && typeof window !== 'undefined' ? window.location.search : ''
  return useMemo(() => (search ? readSharedWallet(search) : null), [search])
}

/**
 * Keeps ?w= in the address bar in step with the wallet (replaceState, so the
 * back button is not flooded). Use on pages where the URL is the share link.
 */
export function useWalletUrlSync(enabled = true, options?: { balances?: boolean }): void {
  const { state, hydrated } = useWallet()
  const encoded = encodeWallet(state, options)
  useEffect(() => {
    if (!enabled || !hydrated) return
    const url = new URL(window.location.href)
    if (state.cards.length === 0 && state.goals.length === 0) url.searchParams.delete(SHARE_PARAM)
    else url.searchParams.set(SHARE_PARAM, encoded)
    const next = url.pathname + (url.search ? `?${url.searchParams.toString().replace(/%7E/gi, '~').replace(/%3A/gi, ':')}` : '') + url.hash
    if (next !== window.location.pathname + window.location.search + window.location.hash) window.history.replaceState(window.history.state, '', next)
  }, [enabled, hydrated, encoded, state.cards.length, state.goals.length])
}

/** Copies the shared wallet into the reader's own ("make it mine"). */
export function useAdoptWallet(): (shared: WalletState) => void {
  return useCallback((s: WalletState) => getWalletStore().set({ ...s, active: null }), [])
}
