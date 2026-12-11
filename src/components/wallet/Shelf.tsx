'use client'

import type { CSSProperties, KeyboardEvent } from 'react'
import cardImages from '@/data/guide/card-images.json'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import type { WalletCard } from '@/lib/guide/store/wallet-state'
import { CardFace } from '@/components/ui/CardFace'
import { faceData } from '@/components/ui/CardPic'
import { rowFill, type MaterialId } from './materials'

type CardImage = { w: number; h: number; portrait: boolean }
const IMAGES = cardImages as Record<string, CardImage>

/** The card's own shape: the bank's image as it is (some are portrait), or the ID-1 box. */
function shapeOf(slug: string): { ratio: number; portrait: boolean } {
  const img = IMAGES[slug]
  if (!img) return { ratio: 1.586, portrait: false }
  return { ratio: img.w / img.h, portrait: img.portrait }
}

/**
 * The wallet as an object: the cards stand on ledges (or brass rails)
 * against a wall, each tucked a little behind the ledge's
 * lip, in the reader's chosen material. Real card images at one scale: a
 * landscape card is as wide as a portrait one is tall, so the shelf reads as
 * the same physical cards. Two to a row on phones, three or four as it widens
 * (container queries in shelf.css); the last row is completed with empty
 * places, so a part-filled shelf says "room for another card".
 *
 * Picking a card (click, tap, Enter or Space) lifts it; the page shows it in
 * hand. Arrow keys move between cards.
 */
export function Shelf({ cards, material, picked, onPick, onAdd, readOnly, label, emptyLabel = 'Add your first card', hydrated }: {
  cards: WalletCard[]
  material: MaterialId
  picked: string | null
  onPick: (slug: string) => void
  /** Omit for a wallet that cannot take more cards (shared, or full). */
  onAdd?: () => void
  readOnly: boolean
  label: string
  emptyLabel?: string
  hydrated: boolean
}) {
  const fill = rowFill(cards.length)
  // Without "Add a card" (a shared wallet), the empty places are all plain.
  const ghosts = Math.max(fill[2], fill[3], fill[4]) - (onAdd ? 1 : 0)
  const empty = cards.length === 0

  const onKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const list = e.currentTarget.closest('.wo-shelf')?.querySelectorAll<HTMLButtonElement>('.wo-card, .wo-add')
    list?.[Math.max(0, Math.min(list.length - 1, i + step))]?.focus()
  }

  return (
    <div
      className="wo-stage"
      data-m={hydrated ? material : undefined}
      data-empty={empty ? '' : undefined}
      data-picked={picked ? '' : undefined}
    >
      <ul className="wo-shelf" aria-label={label} data-f2={fill[2]} data-f3={fill[3]} data-f4={fill[4]} data-add={onAdd ? '' : undefined}>
        {cards.map((h, i) => {
          const c = data.card(h.card)
          if (!c) return null
          const shape = shapeOf(c.slug)
          const isPicked = picked === c.slug
          const pts = h.balance === null ? null : `${formatNumber(h.balance)} ${c.pointsName}`
          return (
            <li key={c.slug} className="wo-cell" data-picked={isPicked ? '' : undefined}>
              <div className="wo-slot">
                <button
                  type="button"
                  className="wo-card"
                  data-portrait={shape.portrait ? '' : undefined}
                  style={{ '--wo-ar': shape.ratio } as CSSProperties}
                  aria-pressed={isPicked}
                  aria-label={`${c.name}${pts ? `, ${pts}` : readOnly ? '' : ', no points entered'}. ${isPicked ? 'In hand' : 'Pick up'}`}
                  onClick={() => onPick(c.slug)}
                  onKeyDown={onKey(i)}
                >
                  <span className="wo-card__face pm-card__face">
                    <CardFace card={faceData(c)} priority={i < 4} />
                  </span>
                </button>
                <span className="wo-contact" aria-hidden />
              </div>
              <span className="wo-ledge" aria-hidden />
              <span className="wo-ledge-sh" aria-hidden />
              <p className="wo-cap" aria-hidden>
                <span className="wo-cap__name">{c.shortName}</span>
                <span className="wo-cap__pts" data-none={h.balance === null ? '' : undefined}>
                  {h.balance === null ? (readOnly ? 'No points entered' : 'Add points') : <><span className="pm-num">{formatNumber(h.balance)}</span> {c.pointsName}</>}
                </span>
              </p>
            </li>
          )
        })}
        {onAdd ? (
          <li className="wo-cell wo-cell--add">
            <div className="wo-slot">
              <button type="button" className="wo-add" onClick={onAdd} onKeyDown={onKey(cards.length)}>
                <span className="wo-add__plus" aria-hidden>+</span>
                <span className="wo-add__text">{empty ? emptyLabel : 'Add a card'}</span>
              </button>
            </div>
            <span className="wo-ledge" aria-hidden />
            <span className="wo-ledge-sh" aria-hidden />
            <p className="wo-cap" aria-hidden><span className="wo-cap__name">&nbsp;</span><span className="wo-cap__pts">&nbsp;</span></p>
          </li>
        ) : null}
        {Array.from({ length: ghosts }, (_, g) => (
          <li key={`g${g}`} className="wo-cell wo-cell--ghost" data-g={g + 1} aria-hidden>
            <div className="wo-slot"><span className="wo-ghost" /></div>
            <span className="wo-ledge" />
            <span className="wo-ledge-sh" />
            <p className="wo-cap"><span className="wo-cap__name">&nbsp;</span><span className="wo-cap__pts">&nbsp;</span></p>
          </li>
        ))}
      </ul>
      {onAdd && !empty ? (
        <div className="wo-more" data-f2={fill[2]} data-f3={fill[3]} data-f4={fill[4]}>
          <button type="button" className="wo-more__btn" onClick={onAdd}>
            <span className="wo-add__plus" aria-hidden>+</span> Add a card
          </button>
        </div>
      ) : null}
    </div>
  )
}
