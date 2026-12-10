'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import './deck.css'

/**
 * A modal sheet on the native <dialog>: focus is trapped and restored, Escape
 * and the backdrop close it, the page behind is inert. A bottom sheet on
 * phones (the content sits within reach of a thumb), a centred panel from
 * 768px. Use it for the CardPicker, or any picker.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="pm-sheet"
      aria-labelledby={id}
      data-surface="paper"
      onClose={onClose}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog element itself.
        if (e.target === ref.current) onClose()
      }}
    >
      <div aria-hidden className="pm-sheet__grip md:hidden" />
      <div className="pm-sheet__head">
        <h2 id={id} className="font-display text-g-h3">{title}</h2>
        <button type="button" className="pm-sheet__close" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <div className="pm-sheet__body">{open ? children : null}</div>
    </dialog>
  )
}
