'use client'

import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { data } from '@/lib/guide/client-data'
import { CardPic } from '@/components/ui/CardPic'
import './picker.css'

export interface PickerHandle {
  open(): void
}

/**
 * "Add a card": a dialog with one search field and every card as its
 * picture, grouped by bank. Picking a card adds it and closes the dialog.
 * The grid is only rendered while the dialog is open, so the home page does
 * not load every card's picture.
 */
export const Picker = forwardRef<PickerHandle, {
  held: string[]
  onPick: (slug: string) => void
  /** The dialog's heading (the compare page says "Add a card to compare"). */
  title?: string
  /** The note under a card already in `held`. */
  heldNote?: string
}>(function Picker({ held, onPick, title = 'Add a card', heldNote = 'In your wallet' }, ref) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  useImperativeHandle(ref, () => ({
    open() {
      setQ('')
      setOpen(true)
      dialog.current?.showModal()
    },
  }))
  const close = () => dialog.current?.close()
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const matches = (slug: string) => {
    const c = data.card(slug)
    if (!c) return false
    const hay = `${c.name} ${c.shortName} ${c.pointsName} ${data.bank(c.bank)?.name ?? ''}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  }
  const groups = data.banks
    .map((b) => ({ bank: b, cards: data.cards.filter((c) => c.bank === b.slug && matches(c.slug)) }))
    .filter((g) => g.cards.length)

  return (
    <dialog ref={dialog} className="wl-picker" aria-labelledby="wl-picker-title" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dialog.current) close() }}>
      {open ? (
        <div className="wl-picker__body">
          <div className="wl-picker__head">
            <h2 id="wl-picker-title" className="pm-h2">{title}</h2>
            <button type="button" className="wl-picker__close" onClick={close} aria-label="Close">×</button>
            <div className="wl-picker__search">
              <label htmlFor="wl-picker-q" className="pm-fieldlabel pm-sr">Search cards</label>
              <input id="wl-picker-q" type="search" className="pm-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by card, bank or points name" autoComplete="off" autoFocus />
            </div>
          </div>
          <div className="wl-picker__list">
            {groups.length === 0 ? <p className="pm-muted">No card matches “{q}”.</p> : null}
            {groups.map(({ bank, cards }) => (
              <section key={bank.slug} aria-labelledby={`wl-pb-${bank.slug}`}>
                <h3 id={`wl-pb-${bank.slug}`} className="wl-picker__bank pm-eyebrow">{bank.name}</h3>
                <ul className="wl-picker__grid">
                  {cards.map((c) => {
                    const isHeld = held.includes(c.slug)
                    return (
                      <li key={c.slug}>
                        <button
                          type="button"
                          className="wl-pick pm-grow"
                          disabled={isHeld}
                          onClick={() => {
                            onPick(c.slug)
                            close()
                          }}
                        >
                          <span className="pm-well"><CardPic card={c} /></span>
                          <span className="wl-pick__name">{c.name}</span>
                          {isHeld ? <span className="wl-pick__note">{heldNote}</span> : null}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      ) : null}
    </dialog>
  )
})
