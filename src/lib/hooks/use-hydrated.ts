'use client'

import { useSyncExternalStore } from 'react'

const noop = () => () => {}

/**
 * False on the server and during hydration, true after. Use it to swap in
 * browser-only values (the reader's date, saved state) without a hydration
 * mismatch: render the same frame on both sides first.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false)
}
