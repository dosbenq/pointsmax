'use client'

import { useRef, type CSSProperties, type KeyboardEvent } from 'react'
import type { ClientCard } from '@/lib/guide/calc'
import { cn } from '../guide/cn'
import { CardObject, type CardSize } from './CardObject'
import './deck.css'

export interface CardDeckProps {
  /** The cards in the fan (keep it to about nine; the picker is for the rest). */
  cards: ClientCard[]
  /** The selected card's slug, raised out of the fan. */
  value: string | null
  onChange: (slug: string) => void
  /** Names the group for screen readers: "Choose a card". */
  label: string
  size?: Extract<CardSize, 'sm' | 'md' | 'lg'>
  /** Degrees between neighbouring cards. */
  spread?: number
  className?: string
}

/**
 * A fanned deck to pick a card from, like cards held in a hand. Each card is
 * a radio in a radio group: tap or click to choose, arrow keys to move along
 * the fan (the choice follows focus, as radios do), Home and End for the
 * ends. The chosen card rises out of the fan. Height is fixed by the card
 * size, so the page never shifts. Renders on the server with the fan laid out.
 */
export function CardDeck({ cards, value, onChange, label, size = 'md', spread = 7, className }: CardDeckProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const n = cards.length
  const mid = (n - 1) / 2
  const current = Math.max(0, cards.findIndex((c) => c.slug === value))

  const move = (to: number) => {
    const i = (to + n) % n
    onChange(cards[i].slug)
    refs.current[i]?.focus()
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') move(current + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') move(current - 1)
    else if (e.key === 'Home') move(0)
    else if (e.key === 'End') move(n - 1)
    else return
    e.preventDefault()
  }

  return (
    <div role="radiogroup" aria-label={label} className={cn('pm-deck', className)} data-size={size} style={{ '--n': n } as CSSProperties} onKeyDown={onKey}>
      {cards.map((card, i) => {
        const selected = card.slug === value
        const off = i - mid
        return (
          <button
            key={card.slug}
            ref={(el) => { refs.current[i] = el }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={card.name}
            tabIndex={i === current ? 0 : -1}
            className="pm-deck__card pm-co-host"
            data-selected={selected ? 'true' : 'false'}
            style={{ '--off': off, '--abs': Math.abs(off), '--spread': `${spread}deg`, zIndex: selected ? n + 1 : i + 1 } as CSSProperties}
            onClick={() => onChange(card.slug)}
          >
            <CardObject card={card} size={size} tilt={false} lifted={selected} shadow />
          </button>
        )
      })}
    </div>
  )
}
