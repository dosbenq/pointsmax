'use client'

import { useLayoutEffect, useRef } from 'react'

/**
 * FLIP re-ranking: children of the returned ref that carry data-flip="<key>"
 * glide from their old place to their new one when the order changes.
 * Transform only, one easing; nothing under reduced motion.
 */
export function useFlip<T extends HTMLElement>(order: string) {
  const ref = useRef<T>(null)
  const last = useRef<Map<string, DOMRect>>(new Map())
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const items = [...root.querySelectorAll<HTMLElement>('[data-flip]')]
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const next = new Map<string, DOMRect>()
    for (const el of items) {
      const key = el.dataset.flip!
      const rect = el.getBoundingClientRect()
      next.set(key, rect)
      const prev = last.current.get(key)
      if (!prev || reduce) continue
      const dy = prev.top - rect.top
      if (Math.abs(dy) < 1) continue
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' })
    }
    last.current = next
  }, [order])
  return ref
}
