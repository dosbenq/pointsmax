// The one way every bar picture here is read: point at a bar, touch it, or use
// the arrow keys. `at` is the bar being read, null when none is.

import type { KeyboardEvent, PointerEvent } from 'react'

export function reading(count: number, at: number | null, onAt: (i: number | null) => void) {
  const to = (i: number) => onAt(Math.min(count - 1, Math.max(0, i)))
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    to(Math.floor(((e.clientX - box.left) / box.width) * count))
  }
  return {
    tabIndex: 0,
    role: 'slider',
    'aria-valuemin': 1,
    'aria-valuemax': count,
    'aria-valuenow': (at ?? count - 1) + 1,
    onPointerMove: point,
    onPointerDown: point,
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') onAt(null) },
    onKeyDown: (e: KeyboardEvent) => {
      const now = at ?? count - 1
      const next = { ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1, Home: 0, End: count - 1 }[e.key]
      if (next === undefined) return
      e.preventDefault()
      to(next)
    },
    onBlur: () => onAt(null),
  }
}

/** Whether a bar's name fits under it: every few from the last, making way for the one being read. */
export const named = (i: number, count: number, at: number | null, every: number): boolean =>
  at === i || ((count - 1 - i) % every === 0 && (at === null || Math.abs(at - i) > every / 2))
