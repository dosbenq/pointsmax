'use client'

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import type { ClientCard } from '@/lib/guide/calc'
import { cn } from '../guide/cn'
import { CardObject } from './CardObject'
import './deck.css'

export interface CardStackProps {
  /** In the reader's order. */
  cards: ClientCard[]
  /** "slots": overlapped top to bottom, each card's top edge showing, like cards in a wallet's slots. "row": overlapped left to right. */
  layout?: 'slots' | 'row'
  /** The card held up (out of its slot). */
  selected?: string | null
  onSelect?: (slug: string | null) => void
  /** Move a card from one position to another. Omit to make the stack fixed. */
  onReorder?: (from: number, to: number) => void
  /** Cards showing their back. */
  flipped?: string[]
  /** Back content for a card (its balance, say). */
  back?: (card: ClientCard) => ReactNode
  /** Accessible name: "Your wallet". */
  label: string
  /** Show the reorder hint under the stack. */
  hint?: boolean
  className?: string
}

const LONG_PRESS = 280

/**
 * Cards held in a wallet: partly hidden behind each other, each one's top
 * edge (or side) showing. Tap or click a card to take it out (onSelect);
 * drag to reorder (with a mouse at once, on touch after a short press, so
 * the page still scrolls); from the keyboard, Space picks a card up, arrows
 * move it, Space drops it and Escape puts it back. Alt with an arrow moves
 * the focused card in one step. Moves are announced. The stack's height is
 * fixed by the number of cards, so nothing shifts on hydration.
 */
export function CardStack({ cards, layout = 'slots', selected = null, onSelect, onReorder, flipped = [], back, label, hint = true, className }: CardStackProps) {
  const n = cards.length
  const root = useRef<HTMLDivElement>(null)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null)
  const [grabbed, setGrabbed] = useState<{ from: number; at: number } | null>(null)
  const [message, setMessage] = useState('')
  const press = useRef<{ index: number; x: number; y: number; timer: number; active: boolean; pointerId: number } | null>(null)
  const vertical = layout === 'slots'

  // While dragging on touch, stop the page from scrolling (touch-action is fixed at pointerdown).
  useEffect(() => {
    const el = root.current
    if (!el) return
    const block = (e: TouchEvent) => {
      if (press.current?.active) e.preventDefault()
    }
    el.addEventListener('touchmove', block, { passive: false })
    return () => el.removeEventListener('touchmove', block)
  }, [])

  const stepPx = () => {
    const first = refs.current[0]
    if (!first) return 1
    const r = first.getBoundingClientRect()
    return vertical ? (r.height || 1) * 0.24 : (r.width || 1) * 0.42
  }

  const startDrag = (i: number, e?: ReactPointerEvent<HTMLButtonElement>) => {
    if (!press.current) return
    press.current.active = true
    if (e) e.currentTarget.setPointerCapture(e.pointerId)
    else refs.current[i]?.setPointerCapture?.(press.current.pointerId)
    setDrag({ from: i, to: i })
  }

  const onDown = (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!onReorder || e.button !== 0) return
    const touch = e.pointerType !== 'mouse'
    const timer = touch ? window.setTimeout(() => startDrag(i), LONG_PRESS) : 0
    press.current = { index: i, x: e.clientX, y: e.clientY, timer, active: false, pointerId: e.pointerId }
  }

  const onMove = (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    const p = press.current
    if (!p || p.index !== i) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!p.active) {
      if (Math.hypot(dx, dy) > 8) {
        window.clearTimeout(p.timer)
        if (e.pointerType === 'mouse') startDrag(i, e)
        else press.current = null // a scroll, not a drag
      }
      return
    }
    const delta = vertical ? dy : dx
    e.currentTarget.style.setProperty(vertical ? '--dy' : '--dx', `${delta}px`)
    const to = Math.max(0, Math.min(n - 1, Math.round(i + delta / stepPx())))
    setDrag((d) => (d && d.to !== to ? { ...d, to } : d))
  }

  const onUp = (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    const p = press.current
    press.current = null
    if (!p) return
    window.clearTimeout(p.timer)
    e.currentTarget.style.removeProperty('--dy')
    e.currentTarget.style.removeProperty('--dx')
    if (p.active && drag) {
      if (drag.to !== drag.from) {
        onReorder?.(drag.from, drag.to)
        setMessage(`${cards[i].name} moved to position ${drag.to + 1} of ${n}.`)
      }
      setDrag(null)
      // Swallow the click that follows a drag.
      const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault() }
      e.currentTarget.addEventListener('click', stop, { capture: true, once: true })
      window.setTimeout(() => e.currentTarget?.removeEventListener('click', stop, { capture: true }), 0)
    }
  }

  const focusAt = (i: number) => requestAnimationFrame(() => refs.current[i]?.focus())

  const onKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!onReorder) return
    const back = vertical ? 'ArrowUp' : 'ArrowLeft'
    const fwd = vertical ? 'ArrowDown' : 'ArrowRight'
    const name = cards[i].name
    if (e.key === ' ') {
      e.preventDefault()
      if (grabbed) {
        setGrabbed(null)
        setMessage(`${name} dropped at position ${i + 1} of ${n}.`)
      } else {
        setGrabbed({ from: i, at: i })
        setMessage(`${name} picked up, position ${i + 1} of ${n}. Use the arrow keys to move it, Space to drop it, Escape to cancel.`)
      }
      return
    }
    if (e.key === 'Escape' && grabbed) {
      e.preventDefault()
      if (grabbed.at !== grabbed.from) onReorder(grabbed.at, grabbed.from)
      setGrabbed(null)
      setMessage(`${name} put back at position ${grabbed.from + 1} of ${n}.`)
      focusAt(grabbed.from)
      return
    }
    if ((e.key === back || e.key === fwd) && (grabbed || e.altKey)) {
      e.preventDefault()
      const to = Math.max(0, Math.min(n - 1, i + (e.key === fwd ? 1 : -1)))
      if (to === i) return
      onReorder(i, to)
      if (grabbed) setGrabbed({ ...grabbed, at: to })
      setMessage(`${name}, position ${to + 1} of ${n}.`)
      focusAt(to)
    }
  }

  // Visual positions while dragging: the dragged card follows the pointer, the others make room.
  const posOf = (i: number) => {
    if (!drag || i === drag.from) return i
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return i - 1
    if (drag.from > drag.to && i < drag.from && i >= drag.to) return i + 1
    return i
  }

  return (
    <div className={className}>
      <div ref={root} role="list" aria-label={label} className="pm-stack" data-layout={layout} style={{ '--n': Math.max(1, n) } as CSSProperties}>
        {cards.map((card, i) => {
          const isSelected = selected === card.slug
          return (
            <div role="listitem" key={card.slug}>
              <button
                ref={(el) => { refs.current[i] = el }}
                type="button"
                className="pm-stack__slot pm-co-host"
                aria-label={`${card.name}${onReorder ? `, position ${i + 1} of ${n}` : ''}`}
                aria-pressed={onSelect ? isSelected : undefined}
                data-selected={isSelected ? 'true' : 'false'}
                data-dragging={drag?.from === i ? 'true' : 'false'}
                data-grabbed={grabbed?.at === i || drag?.from === i ? 'true' : 'false'}
                style={{ '--pos': posOf(i), zIndex: i + 1 } as CSSProperties}
                onClick={() => onSelect?.(isSelected ? null : card.slug)}
                onPointerDown={onDown(i)}
                onPointerMove={onMove(i)}
                onPointerUp={onUp(i)}
                onPointerCancel={onUp(i)}
                onKeyDown={onKey(i)}
              >
                <CardObject card={card} size={vertical ? 'lg' : 'md'} tilt={isSelected} lifted={isSelected} flipped={flipped.includes(card.slug)} back={back?.(card)} shadow={i === n - 1 || isSelected} />
              </button>
            </div>
          )
        })}
      </div>
      <p className="pm-sr" role="status" aria-live="assertive">{message}</p>
      {hint && onReorder && n > 1 ? <p className={cn('pm-stack__hint')}>Drag to reorder (press and hold on a phone), or focus a card and press Space, then the arrow keys.</p> : null}
    </div>
  )
}
