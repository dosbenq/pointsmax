'use client'

// The map store: home, been and want to go, kept in this browser under its
// own key ("pm.map"), apart from the wallet. Same pattern as wallet-store.ts:
// one module-level store, defensive storage, read through
// useSyncExternalStore so the server render and the hydration render agree.

import { useMemo, useSyncExternalStore } from 'react'
import { useHydrated } from '../../hooks/use-hydrated'
import { KNOWN_PLACES } from '../../geo/places'
import { decodeMap, emptyMap, MAP_SHARE_PARAM, MAP_STORAGE_KEY, sanitizeMap, toggleMark, type MapState } from './map-state'

type Listener = () => void

export interface MapStore {
  getState(): MapState
  subscribe(listener: Listener): () => void
  set(next: MapState | ((s: MapState) => MapState)): void
  setHome(id: string): void
  toggle(kind: 'been' | 'want', id: string): void
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const EMPTY_MAP: MapState = emptyMap(KNOWN_PLACES)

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

export function loadMap(storage: StorageLike | null): MapState {
  if (!storage) return EMPTY_MAP
  try {
    const text = storage.getItem(MAP_STORAGE_KEY)
    return text ? sanitizeMap(JSON.parse(text), KNOWN_PLACES) : EMPTY_MAP
  } catch {
    return EMPTY_MAP
  }
}

export function createMapStore(storage: StorageLike | null, initial?: MapState): MapStore {
  let state = initial ?? loadMap(storage)
  const listeners = new Set<Listener>()
  const set: MapStore['set'] = (next) => {
    const clean = sanitizeMap(typeof next === 'function' ? next(state) : next, KNOWN_PLACES)
    if (JSON.stringify(clean) === JSON.stringify(state)) return
    state = clean
    try {
      storage?.setItem(MAP_STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Full or blocked storage: keep the map in memory for this visit.
    }
    listeners.forEach((l) => l())
  }
  return {
    getState: () => state,
    subscribe: (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    set,
    setHome: (home) => set((s) => ({ ...s, home })),
    toggle: (kind, id) => set((s) => toggleMark(s, kind, id)),
  }
}

let shared: MapStore | null = null

export function getMapStore(): MapStore {
  if (typeof window === 'undefined') return createMapStore(null, EMPTY_MAP)
  if (!shared) {
    shared = createMapStore(safeStorage())
    window.addEventListener('storage', (e) => {
      if (e.key === MAP_STORAGE_KEY && shared) shared.set(loadMap(safeStorage()))
    })
  }
  return shared
}

const serverSnapshot = () => EMPTY_MAP

/** The visitor's own map: empty on the server and during hydration, the saved one right after. */
export function useMap(): { state: MapState; store: MapStore; hydrated: boolean } {
  const store = getMapStore()
  const state = useSyncExternalStore(store.subscribe, store.getState, serverSnapshot)
  return { state, store, hydrated: useHydrated() }
}

export function readSharedMap(search: string): MapState | null {
  try {
    return decodeMap(new URLSearchParams(search).get(MAP_SHARE_PARAM), KNOWN_PLACES)
  } catch {
    return null
  }
}

export function useSharedMap(search: string): MapState | null {
  return useMemo(() => (search ? readSharedMap(search) : null), [search])
}
