'use client'

import { animate, useReducedMotion } from 'framer-motion'
import { useLayoutEffect, useRef } from 'react'

/** A number that counts up from zero when it appears or changes. */
export function CountUp({ value, format, duration = 1.2, delay = 0 }: { value: number; format: (n: number) => string; duration?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  const formatRef = useRef(format)
  useLayoutEffect(() => {
    formatRef.current = format
  })

  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    if (reduce) {
      node.textContent = formatRef.current(value)
      return
    }
    node.textContent = formatRef.current(0)
    const controls = animate(0, value, {
      duration,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        node.textContent = formatRef.current(v)
      },
    })
    return () => controls.stop()
  }, [value, reduce, duration, delay])

  return (
    <span ref={ref} aria-label={format(value)}>
      {format(value)}
    </span>
  )
}
