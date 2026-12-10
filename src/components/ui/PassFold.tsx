'use client'

import { useId, useState, type ReactNode } from 'react'

/**
 * The terms of a boarding pass, folded on a phone. On a pass narrower than
 * 30rem the terms sit behind a "Terms" button so a pass is about a third of
 * a screen tall; on a wider pass they are always shown and the button is
 * hidden (CSS container query, so the server render is the same for both).
 */
export function PassFold({ children, label = 'Cap, minimum and timing' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="pm-pass-fold" data-open={open ? 'true' : 'false'}>
      <button type="button" className="pm-pass-fold__btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span>{label}</span>
        <svg aria-hidden viewBox="0 0 12 12" width="12" height="12"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <div id={id} className="pm-pass-fold__body">{children}</div>
    </div>
  )
}
