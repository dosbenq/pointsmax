'use client'

import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { ClientBank, ClientCard } from '@/lib/guide/calc'
import { bankShortName } from '@/lib/guide/calc/read'
import { cn } from '../guide/cn'
import { Chip } from './charts'
import { CardObject } from './CardObject'
import './deck.css'

export interface CardPickerProps {
  cards: ClientCard[]
  banks: ClientBank[]
  /** Selected slugs (one for the instrument, several for a wallet). */
  selected: string[]
  onPick: (slug: string) => void
  /** A line under each card's name: "27 programmes". */
  meta?: (card: ClientCard) => ReactNode
  /** Search box placeholder. */
  placeholder?: string
  /** Focus the search box when shown (in a sheet). */
  autoFocus?: boolean
  className?: string
}

function matches(card: ClientCard, bankName: string, words: string[]): boolean {
  const hay = `${card.name} ${bankName} ${card.pointsName}`.toLowerCase()
  return words.every((w) => hay.includes(w))
}

/**
 * Every card, grouped by bank, with a search box and a row of bank chips.
 * Tiles are toggle buttons (aria-pressed). Arrow keys move between tiles
 * (up and down by row), so the grid is quick from a keyboard; on a phone the
 * tiles are two to a row and large enough for a thumb. Cards closed to new
 * applicants are still listed (people hold them).
 */
export function CardPicker({ cards, banks, selected, onPick, meta, placeholder = 'Search 56 cards: Infinia, Atlas, Platinum', autoFocus = false, className }: CardPickerProps) {
  const [query, setQuery] = useState('')
  const [bank, setBank] = useState<string | null>(null)
  const id = useId()
  const grid = useRef<HTMLDivElement>(null)
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const bankName = useMemo(() => new Map(banks.map((b) => [b.slug, b.name])), [banks])
  const groups = banks
    .filter((b) => !bank || b.slug === bank)
    .map((b) => ({ bank: b, cards: cards.filter((c) => c.bank === b.slug && matches(c, b.name, words)) }))
    .filter((g) => g.cards.length > 0)
  const shown = groups.reduce((n, g) => n + g.cards.length, 0)

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const tiles = [...(grid.current?.querySelectorAll<HTMLButtonElement>('.pm-picker__tile') ?? [])]
    const i = tiles.indexOf(document.activeElement as HTMLButtonElement)
    if (i === -1) return
    const here = tiles[i].getBoundingClientRect()
    let next = -1
    if (e.key === 'ArrowRight') next = Math.min(tiles.length - 1, i + 1)
    else if (e.key === 'ArrowLeft') next = Math.max(0, i - 1)
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const down = e.key === 'ArrowDown'
      const candidates = tiles.map((t, j) => ({ j, r: t.getBoundingClientRect() })).filter(({ r }) => (down ? r.top > here.top + 4 : r.top < here.top - 4))
      const row = down ? Math.min(...candidates.map((c) => c.r.top)) : Math.max(...candidates.map((c) => c.r.top))
      const best = candidates.filter((c) => Math.abs(c.r.top - row) < 4).sort((a, b) => Math.abs(a.r.left - here.left) - Math.abs(b.r.left - here.left))[0]
      next = best ? best.j : -1
    } else return
    if (next >= 0) {
      e.preventDefault()
      tiles[next].focus()
      tiles[next].scrollIntoView({ block: 'nearest' })
    }
  }

  return (
    <div className={cn('pm-picker', className)}>
      <div className="pm-picker__search pm-field">
        <svg aria-hidden viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-fg-muted"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" strokeLinecap="round" /></svg>
        <label htmlFor={id} className="pm-sr">Search cards</label>
        <input id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} autoComplete="off" enterKeyHint="search" autoFocus={autoFocus} />
      </div>
      <div className="pm-picker__banks" role="group" aria-label="Filter by bank">
        <Chip as="button" pressed={bank === null} onClick={() => setBank(null)}>All banks</Chip>
        {banks.map((b) => (
          <Chip key={b.slug} as="button" pressed={bank === b.slug} onClick={() => setBank(bank === b.slug ? null : b.slug)} count={cards.filter((c) => c.bank === b.slug).length}>
            {bankShortName(b.name)}
          </Chip>
        ))}
      </div>
      <p className="pm-sr" role="status" aria-live="polite">{words.length || bank ? `${shown} ${shown === 1 ? 'card' : 'cards'} shown` : ''}</p>
      <div ref={grid} onKeyDown={onKey} className="grid gap-6">
        {groups.map((g) => (
          <section key={g.bank.slug} className="pm-picker__group" aria-labelledby={`${id}-${g.bank.slug}`}>
            <h3 id={`${id}-${g.bank.slug}`} className="pm-label">{g.bank.name}</h3>
            <div className="pm-picker__grid">
              {g.cards.map((c) => (
                <button key={c.slug} type="button" className="pm-picker__tile pm-co-host" aria-pressed={selected.includes(c.slug)} onClick={() => onPick(c.slug)}>
                  <CardObject card={c} size="fill" tilt={false} shadow={false} />
                  <span className="pm-picker__name">{c.name.replace(new RegExp(`^${bankShortName(bankName.get(c.bank) ?? '')}\\s+`, 'i'), '')}</span>
                  {meta ? <span className="pm-picker__meta">{meta(c)}</span> : null}
                </button>
              ))}
            </div>
          </section>
        ))}
        {shown === 0 ? <p className="pm-picker__empty">No card matches “{query.trim()}”.</p> : null}
      </div>
    </div>
  )
}
