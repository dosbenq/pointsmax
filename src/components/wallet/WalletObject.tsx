'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import type { ClientCard } from '@/lib/guide/calc'
import { WalletSurface } from '@/components/guide/art/wallet/WalletSurface'
import { WALLET_MAX_CARDS } from '@/components/guide/art/wallet/geometry'
import type { WalletMaterialId } from '@/components/guide/art/wallet/materials'
import { CardObject } from '@/components/ui/CardObject'
import { useHydrated } from '@/lib/hooks/use-hydrated'

export interface WalletObjectProps {
  cards: ClientCard[]
  material: WalletMaterialId
  /** The card in hand (lifted out of its pocket), if any. */
  held: string | null
  onHold: (slug: string | null) => void
  /** Cards showing their back. */
  flipped: string[]
  onFlip: (slug: string) => void
  /** Back content per card (its balance). */
  back: (card: ClientCard) => ReactNode
  /** Reorder (own wallet only). Omit for a fixed wallet. */
  onMove?: (from: number, to: number) => void
  /** Asks to remove a card (Delete key); the owner sets `leaving`. Own wallet only. */
  onRequestRemove?: (slug: string) => void
  /** The card being played out; onRemove is called once it has lifted away. */
  leaving?: string | null
  onRemove?: (slug: string) => void
  label: string
  /** Which wallet is shown (example, own, shared...). When it changes, cards appear in place: only changes within one wallet animate. */
  scene?: string
  /** Announcements from the wallet (moves, picks). */
  onAnnounce?: (text: string) => void
  className?: string
}

type Rects = Map<string, { x: number; y: number }>
const LONG_PRESS = 280
/** The foundation's spring (a linear() curve) for WAAPI, which cannot read CSS variables. */
const spring = () => (typeof window !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue('--pm-spring').trim()) || 'cubic-bezier(.2,.7,.2,1)'
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The physical wallet: the art library's WalletSurface in the reader's
 * material, holding their cards as objects. A card can be picked up (click,
 * tap, Enter or Space): it rises out of its pocket, tilts to the pointer and
 * can be flipped. Own wallets also reorder: drag a card (with a mouse at
 * once, on touch after a short press) and the others make room; from the
 * keyboard, pick a card up and move it with the arrow keys. Cards that move
 * glide to their new pocket (FLIP), new cards drop in, removed ones lift out.
 */
export function WalletObject({ cards: all, material, held, onHold, flipped, onFlip, back, onMove, onRequestRemove, leaving = null, onRemove, label, scene = '', onAnnounce, className }: WalletObjectProps) {
  const cards = all.slice(0, WALLET_MAX_CARDS)
  const n = cards.length
  const hydrated = useHydrated()
  const frame = useRef<HTMLDivElement>(null)
  const last = useRef<Rects>(new Map())
  const lastScene = useRef<string | null>(null)
  const [drag, setDrag] = useState<{ from: number; to: number; dx: number; dy: number } | null>(null)
  const [focusIndex, setFocusIndex] = useState(0)
  const press = useRef<{ index: number; x: number; y: number; timer: number; active: boolean; pointerId: number; centres: { x: number; y: number }[] } | null>(null)
  const pendingFocus = useRef<string | null>(null)
  const order = cards.map((c) => c.slug).join('|')

  const measure = useCallback((): Rects => {
    const f = frame.current
    const out: Rects = new Map()
    if (!f) return out
    const base = f.getBoundingClientRect()
    f.querySelectorAll<HTMLElement>('[data-wl-card]').forEach((el) => {
      const r = el.getBoundingClientRect()
      out.set(el.dataset.wlCard as string, { x: r.left - base.left, y: r.top - base.top })
    })
    return out
  }, [])

  // FLIP: cards that changed pocket glide from where they were; new cards drop in.
  useLayoutEffect(() => {
    const f = frame.current
    if (!f) return
    const now = measure()
    if (lastScene.current === scene && !reduced()) {
      f.querySelectorAll<HTMLElement>('[data-wl-card]').forEach((el) => {
        const slug = el.dataset.wlCard as string
        const before = last.current.get(slug)
        const after = now.get(slug)
        if (!after) return
        if (!before) {
          el.animate([{ transform: 'translate3d(0,-115%,0) rotate(-4deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: spring() })
          return
        }
        const dx = before.x - after.x
        const dy = before.y - after.y
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return
        el.animate([{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' })
      })
    }
    lastScene.current = scene
    last.current = now
    if (pendingFocus.current) {
      f.querySelector<HTMLElement>(`[data-wl-card="${pendingFocus.current}"]`)?.focus({ preventScroll: true })
      pendingFocus.current = null
    }
  }, [order, measure, scene])

  // Keep the remembered positions fresh when the frame changes size.
  useEffect(() => {
    const f = frame.current
    if (!f || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      if (!drag) last.current = measure()
    })
    ro.observe(f)
    return () => ro.disconnect()
  }, [measure, drag])

  // While a touch drag is on, the page must not scroll.
  useEffect(() => {
    const f = frame.current
    if (!f) return
    const block = (e: TouchEvent) => {
      if (press.current?.active) e.preventDefault()
    }
    f.addEventListener('touchmove', block, { passive: false })
    return () => f.removeEventListener('touchmove', block)
  }, [])

  // Played out, then removed.
  useEffect(() => {
    if (!leaving) return
    const t = window.setTimeout(() => {
      last.current = measure()
      onRemove?.(leaving)
    }, reduced() ? 0 : 260)
    return () => window.clearTimeout(t)
  }, [leaving, onRemove, measure])

  const slotCentres = () => {
    const f = frame.current
    if (!f) return []
    return Array.from({ length: n }, (_, i) => {
      const el = f.querySelector<HTMLElement>(`.pma-wslot[data-i="${i}"]`)
      const r = el?.getBoundingClientRect()
      return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: 0, y: 0 }
    })
  }

  const startDrag = (i: number) => {
    const p = press.current
    if (!p) return
    p.active = true
    p.centres = slotCentres()
    const el = frame.current?.querySelector<HTMLElement>(`[data-wl-index="${i}"]`)
    try {
      el?.setPointerCapture(p.pointerId)
    } catch {
      // The pointer may already be gone (a quick tap); the drag simply ends.
    }
    setDrag({ from: i, to: i, dx: 0, dy: 0 })
  }

  const onDown = (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!onMove || e.button !== 0 || n < 2) return
    const touch = e.pointerType !== 'mouse'
    const timer = touch ? window.setTimeout(() => startDrag(i), LONG_PRESS) : 0
    press.current = { index: i, x: e.clientX, y: e.clientY, timer, active: false, pointerId: e.pointerId, centres: [] }
  }

  const onPointerMove = (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    const p = press.current
    if (!p || p.index !== i) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!p.active) {
      if (Math.hypot(dx, dy) > 7) {
        window.clearTimeout(p.timer)
        if (e.pointerType === 'mouse') startDrag(i)
        else press.current = null // a scroll, not a drag
      }
      return
    }
    const centres = p.centres
    let to = i
    let best = Infinity
    centres.forEach((c, j) => {
      const d = Math.hypot(c.x - e.clientX, c.y - e.clientY)
      if (d < best) {
        best = d
        to = j
      }
    })
    setDrag({ from: i, to, dx, dy })
  }

  const onUp = (i: number) => () => {
    const p = press.current
    press.current = null
    if (!p) return
    window.clearTimeout(p.timer)
    if (!p.active || !drag) return
    const { from, to } = drag
    last.current = measure()
    setDrag(null)
    if (to !== from) {
      pendingFocus.current = cards[i].slug
      onMove?.(from, to)
      onAnnounce?.(`${cards[i].name} moved to pocket ${to + 1} of ${n}.`)
    }
    // Swallow the click that follows a drag.
    const el = frame.current?.querySelector<HTMLElement>(`[data-wl-index="${i}"]`)
    const stop = (ev: Event) => {
      ev.stopPropagation()
      ev.preventDefault()
    }
    el?.addEventListener('click', stop, { capture: true, once: true })
    window.setTimeout(() => el?.removeEventListener('click', stop, { capture: true }), 0)
  }

  // While dragging, the others step aside: each shown at the pocket it will take.
  const posOf = (i: number) => {
    if (!drag || i === drag.from) return i
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return i - 1
    if (drag.from > drag.to && i < drag.from && i >= drag.to) return i + 1
    return i
  }
  const shiftOf = (i: number): { x: number; y: number } => {
    const p = press.current
    const to = posOf(i)
    if (!drag || to === i || !p?.centres.length) return { x: 0, y: 0 }
    return { x: p.centres[to].x - p.centres[i].x, y: p.centres[to].y - p.centres[i].y }
  }

  const focusCard = (i: number) => {
    setFocusIndex(i)
    frame.current?.querySelector<HTMLElement>(`[data-wl-index="${i}"]`)?.focus()
  }

  const onKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const card = cards[i]
    const isHeld = held === card.slug
    const back = e.key === 'ArrowLeft' || e.key === 'ArrowUp'
    const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown'
    if (back || fwd) {
      e.preventDefault()
      const to = Math.max(0, Math.min(n - 1, i + (fwd ? 1 : -1)))
      if (to === i) return
      if (isHeld && onMove) {
        last.current = measure()
        pendingFocus.current = card.slug
        setFocusIndex(to)
        onMove(i, to)
        onAnnounce?.(`${card.name}, pocket ${to + 1} of ${n}.`)
      } else focusCard(to)
      return
    }
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      focusCard(e.key === 'Home' ? 0 : n - 1)
      return
    }
    if (e.key === 'Escape' && isHeld) {
      e.preventDefault()
      onHold(null)
      return
    }
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault()
      onFlip(card.slug)
      return
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && onRequestRemove) {
      e.preventDefault()
      onRequestRemove(card.slug)
    }
  }

  const tabIndexFor = (i: number) => (i === Math.min(focusIndex, n - 1) ? 0 : -1)

  return (
    <div ref={frame} className={['wl-frame', className].filter(Boolean).join(' ')} data-n={n} data-hydrated={hydrated ? '' : undefined} data-dragging={drag ? '' : undefined}>
      <WalletSurface material={material} count={n} label={label}>
        {(slot) => {
          const card = cards[slot.index]
          if (!card) return null
          const i = slot.index
          const isHeld = held === card.slug
          const isDragged = drag?.from === i
          const shift = shiftOf(i)
          const style = (isDragged
            ? { '--wl-dx': `${drag.dx}px`, '--wl-dy': `${drag.dy}px` }
            : { '--wl-dx': `${shift.x}px`, '--wl-dy': `${shift.y}px` }) as CSSProperties
          return (
            <button
              type="button"
              key={card.slug}
              data-wl-card={card.slug}
              data-wl-index={i}
              data-held={isHeld ? 'true' : 'false'}
              data-drag={isDragged ? 'true' : drag && (shift.x || shift.y) ? 'shift' : undefined}
              data-leaving={leaving === card.slug ? 'true' : undefined}
              className="wl-card pm-co-host"
              style={style}
              tabIndex={tabIndexFor(i)}
              aria-pressed={isHeld}
              aria-label={`${card.name}, pocket ${i + 1} of ${n}${isHeld ? ', in hand' : ''}`}
              onFocus={() => setFocusIndex(i)}
              onClick={() => onHold(isHeld ? null : card.slug)}
              onKeyDown={onKey(i)}
              onPointerDown={onDown(i)}
              onPointerMove={onPointerMove(i)}
              onPointerUp={onUp(i)}
              onPointerCancel={onUp(i)}
            >
              <CardObject
                card={card}
                size="fill"
                tilt={isHeld}
                maxTilt={9}
                lifted={isHeld || isDragged}
                flipped={flipped.includes(card.slug)}
                back={back(card)}
                shadow={isHeld || isDragged}
                tab={card.shortName}
                priority={i < 4}
                transitionName
              />
            </button>
          )
        }}
      </WalletSurface>
    </div>
  )
}
