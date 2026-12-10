'use client'

import { useCallback, useEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import type { ClientCard } from '@/lib/guide/calc'
import { cn } from '../guide/cn'
import { CardFace, bankLabel, bankTint, faceLabel, type CardFaceData } from './CardFace'
import { vtName as makeVtName } from './vt-names'
import { CardBack } from '../guide/art/cards/CardExtras'
import './card-object.css'

export type CardSize = 'xs' | 'sm' | 'md' | 'lg' | 'hero' | 'fill'

/**
 * A ClientCard (from the client bundle) as a face: art path and bank label
 * resolved without importing the bundle, so a page that only shows cards does
 * not ship the data.
 */
export function faceData(card: ClientCard): CardFaceData {
  return { slug: card.slug, name: card.name, bankSlug: card.bank, bankName: bankLabel({ bankSlug: card.bank, slug: card.slug }) || card.bank, art: card.art ? `/card-art/${card.slug}.svg` : null }
}

export interface CardObjectProps {
  /** The card, from the client bundle (data.card(slug)), or a ready face. */
  card: ClientCard | CardFaceData
  size?: CardSize
  /** Pointer-driven tilt. Default: on from md up. Touch tilts while the finger is down (vertical scrolling still works). */
  tilt?: boolean
  /** Most tilt, in degrees. */
  maxTilt?: number
  /** Held up: higher, lit, softer shadow (a selected card, the card in hand). */
  lifted?: boolean
  /** Shows the back face. Animates on the spring (instant under reduced motion). */
  flipped?: boolean
  /** Content for the back (a balance, a note). Default: our plain card back with the card's name. */
  back?: ReactNode
  /** Contact shadow on the surface below. */
  shadow?: boolean
  /** Load the illustration eagerly (the hero card). */
  priority?: boolean
  /** Name this card for a view transition between pages (see view-transitions.tsx). True: "card-<slug>". */
  transitionName?: string | boolean
  /**
   * A name tab that rises above the card on hover, keyboard focus in its host,
   * or when lifted (for cards on a surface, in wallet slots). Never clipped:
   * it sits outside the card, above it; keep room above the top row.
   */
  tab?: ReactNode
  /** Announce the card as an image with this name. Default: decorative (the name is in nearby text). */
  label?: string
  className?: string
  style?: CSSProperties
}

function isFace(card: ClientCard | CardFaceData): card is CardFaceData {
  return 'bankName' in card
}

/**
 * A card as a physical object: depth, pointer-driven tilt, a highlight that
 * follows the pointer, a contact shadow, lift and an optional flip. Renders
 * fully on the server (no layout change on hydration); the tilt switches on
 * after hydration. Wrap it in a link or button with class "pm-co-host" to
 * lift it on hover and keyboard focus.
 */
export function CardObject({
  card,
  size = 'md',
  tilt,
  maxTilt = 11,
  lifted = false,
  flipped = false,
  back,
  shadow = true,
  priority = false,
  transitionName,
  tab,
  label,
  className,
  style,
}: CardObjectProps) {
  const face = isFace(card) ? card : faceData(card)
  const tiltOn = tilt ?? (size !== 'xs' && size !== 'sm')
  const root = useRef<HTMLDivElement>(null)
  const frame = useRef(0)
  const target = useRef({ px: 0.5, py: 0.35 })

  const write = useCallback(() => {
    frame.current = 0
    const el = root.current
    if (!el) return
    const { px, py } = target.current
    el.style.setProperty('--px', px.toFixed(3))
    el.style.setProperty('--py', py.toFixed(3))
    // The art library's CardSheen follows these (0 to 100).
    el.style.setProperty('--pma-sheen-x', (px * 100).toFixed(1))
    el.style.setProperty('--pma-sheen-y', (py * 100).toFixed(1))
    el.style.setProperty('--ry', `${((px - 0.5) * 2 * maxTilt).toFixed(2)}deg`)
    el.style.setProperty('--rx', `${((0.5 - py) * 2 * maxTilt * 0.8).toFixed(2)}deg`)
  }, [maxTilt])

  const track = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const el = root.current
    if (!el || !tiltOn) return
    if (e.pointerType === 'touch' && e.buttons === 0) return
    const r = el.getBoundingClientRect()
    target.current = { px: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), py: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }
    el.dataset.active = 'on'
    el.dataset.tracking = 'on'
    if (!frame.current) frame.current = requestAnimationFrame(write)
  }, [tiltOn, write])

  const release = useCallback(() => {
    const el = root.current
    if (!el) return
    if (frame.current) cancelAnimationFrame(frame.current)
    frame.current = 0
    el.dataset.active = 'off'
    el.dataset.tracking = 'off'
    // Back to rest on the spring.
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
    el.style.setProperty('--px', '0.5')
    el.style.setProperty('--py', '0.35')
  }, [])

  useEffect(() => () => {
    if (frame.current) cancelAnimationFrame(frame.current)
  }, [])

  const vt = transitionName === true ? makeVtName('card', face.slug) : transitionName || undefined
  const tint = bankTint(face)
  const backStyle = { '--pm-t0': tint[0], '--pm-t1': tint[1], '--pm-t2': tint[2] } as CSSProperties

  return (
    <div
      ref={root}
      data-size={size}
      data-tilt={tiltOn ? 'on' : 'off'}
      data-lifted={lifted ? 'true' : 'false'}
      data-flipped={flipped ? 'true' : 'false'}
      data-shadow={shadow ? 'on' : 'off'}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('pm-co', className)}
      style={style}
      onPointerMove={tiltOn ? track : undefined}
      onPointerDown={tiltOn ? track : undefined}
      onPointerLeave={tiltOn ? release : undefined}
      onPointerUp={tiltOn ? (e) => (e.pointerType === 'touch' ? release() : undefined) : undefined}
      onPointerCancel={tiltOn ? release : undefined}
    >
      <div className="pm-co__cast" />
      <div className="pm-co__shadow" />
      {tab ? <div className="pm-co__tab">{tab}</div> : null}
      <div className="pm-co__body" style={vt ? { viewTransitionName: vt } : undefined}>
        <div className="pm-co__front">
          <CardFace card={face} priority={priority} />
          <span className="pm-co__glare" />
          <span className="pm-co__sheen" />
        </div>
        <div className="pm-co__back" style={backStyle}>
          {/* Our card back (art library): signature strip, hologram, chip; content on top. */}
          <CardBack slug={face.slug} className="absolute inset-0 h-full w-full" />
          {back ? <div className="pm-co__back-content">{back}</div> : <span className="pm-sr">{faceLabel(face)}</span>}
        </div>
      </div>
    </div>
  )
}
