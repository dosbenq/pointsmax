'use client'

import { useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * FLIP re-ranking: children with `data-flip` keep their identity across
 * renders; when the order changes, each slides from where it was to where it
 * is (transform only). Nothing moves under reduced motion or on first paint.
 */
export function useFlip(container: RefObject<HTMLElement | null>, key: unknown): void {
  const last = useRef<Map<string, DOMRect>>(new Map())
  useLayoutEffect(() => {
    const el = container.current
    if (!el) return
    const items = [...el.querySelectorAll<HTMLElement>('[data-flip]')]
    const now = new Map(items.map((i) => [i.dataset.flip as string, i.getBoundingClientRect()]))
    const before = last.current
    last.current = now
    if (before.size === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const item of items) {
      const was = before.get(item.dataset.flip as string)
      const is = now.get(item.dataset.flip as string)
      if (!was || !is) continue
      const dy = was.top - is.top
      if (Math.abs(dy) < 2 || typeof item.animate !== 'function') continue
      item.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.2,.7,.2,1)' })
    }
  }, [container, key])
}
