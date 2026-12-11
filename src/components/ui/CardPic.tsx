import type { CSSProperties } from 'react'
import type { ClientCard } from '@/lib/guide/calc'
import { CardFace, bankLabel, type CardFaceData } from './CardFace'

/** A card from the client bundle as what CardFace draws (art path and bank label, without importing the bundle). */
export function faceData(card: ClientCard): CardFaceData {
  return { slug: card.slug, name: card.name, bankSlug: card.bank, bankName: bankLabel({ bankSlug: card.bank, slug: card.slug }) || card.bank, art: card.art ? `/card-art/${card.slug}.svg` : null }
}

/**
 * A card's picture in an ID-1 box (1.586 : 1). Decorative: the card's name
 * is always printed beside or under it, never read from the picture. Put it
 * inside an element with class "pm-grow" to make it grow a little on hover
 * and keyboard focus.
 */
export function CardPic({ card, priority = false, className, style }: { card: ClientCard; priority?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <span className={['pm-cardpic pm-card__face', className].filter(Boolean).join(' ')} style={style} aria-hidden>
      <CardFace card={faceData(card)} priority={priority} />
    </span>
  )
}
