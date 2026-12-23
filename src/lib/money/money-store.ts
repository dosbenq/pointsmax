'use client'

// The money store: everything the money page knows, kept in this browser under
// its own key ("pm.money"). Same pattern as map-store.ts.

import { useSyncExternalStore } from 'react'
import { useHydrated } from '../hooks/use-hydrated'
import { EMPTY_MONEY, MONEY_STORAGE_KEY, sanitizeMoney, type MoneyState } from './money-state'

type Listener = () => void

export interface MoneyStore {
  getState(): MoneyState
  subscribe(listener: Listener): () => void
  /** Returns false when the browser could not keep it (full or blocked storage); it then lasts for this visit. */
  set(next: (s: MoneyState) => MoneyState): boolean
  clear(): void
}

interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function safeStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

function load(storage: StorageLike | null): MoneyState {
  try {
    const text = storage?.getItem(MONEY_STORAGE_KEY)
    return text ? sanitizeMoney(JSON.parse(text)) : EMPTY_MONEY
  } catch {
    return EMPTY_MONEY
  }
}

export function createMoneyStore(storage: StorageLike | null): MoneyStore & { reload(): void } {
  let state = load(storage)
  const listeners = new Set<Listener>()
  const tell = () => listeners.forEach((l) => l())
  return {
    getState: () => state,
    subscribe: (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    set: (next) => {
      state = next(state)
      let kept = true
      try {
        if (storage) storage.setItem(MONEY_STORAGE_KEY, JSON.stringify(state))
        else kept = false
      } catch {
        kept = false
      }
      tell()
      return kept
    },
    clear: () => {
      state = EMPTY_MONEY
      try {
        storage?.removeItem(MONEY_STORAGE_KEY)
      } catch {
        // Blocked storage held nothing to begin with.
      }
      tell()
    },
    reload: () => {
      state = load(storage)
      tell()
    },
  }
}

let shared: ReturnType<typeof createMoneyStore> | null = null

function getMoneyStore(): MoneyStore {
  if (typeof window === 'undefined') return createMoneyStore(null)
  if (!shared) {
    shared = createMoneyStore(safeStorage())
    window.addEventListener('storage', (e) => {
      if (e.key === MONEY_STORAGE_KEY || e.key === null) shared?.reload()
    })
  }
  return shared
}

/** The visitor's own money: empty on the server and during hydration, the saved one right after. */
export function useMoney(): { state: MoneyState; store: MoneyStore; hydrated: boolean } {
  const store = getMoneyStore()
  const state = useSyncExternalStore(store.subscribe, store.getState, () => EMPTY_MONEY)
  return { state, store, hydrated: useHydrated() }
}
