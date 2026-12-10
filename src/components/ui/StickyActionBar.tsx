'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '../guide/cn'
import './sticky-bar.css'

/**
 * A bar fixed to the bottom of the screen that shows only while its inline
 * twin (the element with id `twinId`, e.g. the hero's "Add to wallet") is out
 * of view, so the action is always in reach without appearing twice. Slides
 * by transform; hidden from assistive tech while hidden.
 */
export function StickyActionBar({ twinId, children, className }: { twinId: string; children: ReactNode; className?: string }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const twin = document.getElementById(twinId)
    if (!twin || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0))
    io.observe(twin)
    return () => io.disconnect()
  }, [twinId])
  return (
    <div className={cn('pm-sticky-bar', className)} data-show={show ? 'true' : 'false'} aria-hidden={!show} inert={!show}>
      <div className="pm-sticky-bar__inner" data-surface="night">{children}</div>
    </div>
  )
}
