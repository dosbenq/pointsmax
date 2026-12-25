'use client'

// "Hide amounts" is one switch for every money page. It lasts until the tab is
// closed, so nothing shows again just because another page was opened.

import { useCallback, useSyncExternalStore } from 'react'

const KEY = 'pm.money.hidden'
const listeners = new Set<() => void>()
let hidden: boolean | null = null

const read = (): boolean => {
  if (hidden === null) {
    try {
      hidden = window.sessionStorage.getItem(KEY) === '1'
    } catch {
      hidden = false
    }
  }
  return hidden
}
const watch = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useHideAmounts(): [boolean, () => void] {
  const value = useSyncExternalStore(watch, read, () => false)
  const toggle = useCallback(() => {
    hidden = !read()
    try {
      if (hidden) window.sessionStorage.setItem(KEY, '1')
      else window.sessionStorage.removeItem(KEY)
    } catch {
      // It still holds until the page is left.
    }
    listeners.forEach((l) => l())
  }, [])
  return [value, toggle]
}
