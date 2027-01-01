'use client'

// The money store: everything the money page knows, kept in this browser under
// a key of its own for each region ("pm.money", "pm.money.us"). Same pattern as map-store.ts.

import { useSyncExternalStore } from 'react'
import { useHydrated } from '../hooks/use-hydrated'
import { emptyMoney, sanitizeMoney, type MoneyState } from './money-state'
import { REGIONS, type RegionId } from './region'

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

function load(storage: StorageLike | null, region: RegionId): MoneyState {
  try {
    const text = storage?.getItem(REGIONS[region].storageKey)
    return text ? { ...sanitizeMoney(JSON.parse(text)), region } : emptyMoney(region)
  } catch {
    return emptyMoney(region)
  }
}

export function createMoneyStore(storage: StorageLike | null, region: RegionId = 'in'): MoneyStore & { reload(): void } {
  const key = REGIONS[region].storageKey
  let state = load(storage, region)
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
        if (storage) storage.setItem(key, JSON.stringify(state))
        else kept = false
      } catch {
        kept = false
      }
      tell()
      return kept
    },
    clear: () => {
      state = emptyMoney(region)
      try {
        storage?.removeItem(key)
      } catch {
        // Blocked storage held nothing to begin with.
      }
      tell()
    },
    reload: () => {
      state = load(storage, region)
      tell()
    },
  }
}

const shared: Partial<Record<RegionId, ReturnType<typeof createMoneyStore>>> = {}

function getMoneyStore(region: RegionId): MoneyStore {
  if (typeof window === 'undefined') return createMoneyStore(null, region)
  const had = shared[region]
  if (had) return had
  const store = createMoneyStore(safeStorage(), region)
  window.addEventListener('storage', (e) => {
    if (e.key === REGIONS[region].storageKey || e.key === null) store.reload()
  })
  return (shared[region] = store)
}

/** The visitor's own money in one region: empty on the server and during hydration, the saved one right after. */
export function useMoneyIn(region: RegionId): { state: MoneyState; store: MoneyStore; hydrated: boolean } {
  const store = getMoneyStore(region)
  const state = useSyncExternalStore(store.subscribe, store.getState, () => emptyMoney(region))
  return { state, store, hydrated: useHydrated() }
}
