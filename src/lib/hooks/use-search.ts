'use client'

import { useSyncExternalStore } from 'react'

// The page's query string as a value React can follow: '' on the server and
// during hydration, the real one after; updated by replaceSearch().

const EVENT = 'pm-search-change'

function subscribe(cb: () => void): () => void {
  window.addEventListener('popstate', cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener('popstate', cb)
    window.removeEventListener(EVENT, cb)
  }
}

export function useSearch(): string {
  return useSyncExternalStore(subscribe, () => window.location.search, () => '')
}

/** Replaces the query string without a navigation or a new history entry. */
export function replaceSearch(search: string): void {
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${search}${window.location.hash}`)
  window.dispatchEvent(new Event(EVENT))
}
