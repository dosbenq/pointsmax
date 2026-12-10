'use client'

import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from 'react'
import { cn } from '../guide/cn'
import './reveal.css'

/**
 * Plays an entrance once, the first time the content scrolls into view.
 * Progressive: the server render is fully visible; after hydration, only
 * content that is still below the fold is set to "pending" and revealed when
 * it arrives, so nothing above the fold ever flashes or waits for JavaScript.
 * Children with the class "pm-stagger" (or any child, with stagger) enter one
 * after another. Charts, meters and passes react to [data-reveal='pending']
 * in their own CSS (bars at zero, donut undrawn), so they fill in on arrival.
 */
export function Reveal({
  as: Tag = 'div',
  children,
  className,
  style,
  stagger = false,
  effect = 'rise',
  threshold = 0.2,
}: {
  as?: ElementType
  children: ReactNode
  className?: string
  style?: CSSProperties
  /** Stagger the direct children. */
  stagger?: boolean
  /** "rise": fade up a few pixels; "fade": opacity only; "none": no entrance of its own (children animate). */
  effect?: 'rise' | 'fade' | 'none'
  threshold?: number
}) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const r = el.getBoundingClientRect()
    if (r.top < window.innerHeight * 0.92) return // already in view: leave it alone
    el.dataset.reveal = 'pending'
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        el.dataset.reveal = 'shown'
        io.disconnect()
      }
    }, { threshold, rootMargin: '0px 0px -8% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [threshold])
  return (
    <Tag ref={ref} className={cn('pm-reveal', stagger && 'pm-reveal--stagger', className)} data-effect={effect} style={style}>
      {children}
    </Tag>
  )
}
