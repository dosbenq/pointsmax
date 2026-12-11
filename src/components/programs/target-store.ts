'use client'

import { useSyncExternalStore } from 'react'

// The "I need N miles" figure on a programme page, shared by the price table
// (a tapped price fills it) and "Cards that transfer here" (which reads it).
// Null on the server and until the reader sets it.

let target: number | null = null
const listeners = new Set<() => void>()

export function setTarget(n: number | null): void {
  target = n
  for (const l of listeners) l()
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useTarget(): number | null {
  return useSyncExternalStore(subscribe, () => target, () => null)
}
