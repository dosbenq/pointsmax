import { cn } from './cn'
import type { Card } from '@/lib/guide/types'
import { CardFace, bankKeyFor, faceLabel as faceLabelV2 } from '../ui/CardFace'
import './styles/card-lift.css'

export { bankKeyFor }

const SIZES = {
  sm: 'w-14',
  md: 'w-24',
  lg: 'w-56 sm:w-64 lg:w-72',
} as const

type CardLike = Pick<Card, 'slug' | 'name' | 'bank' | 'bankSlug' | 'art'>

/** The name as printed on our illustration: the card without its bank's name around it. */
export function faceLabel(card: Pick<Card, 'slug' | 'name' | 'bank'>): string {
  return faceLabelV2({ slug: card.slug, name: card.name, bankName: card.bank })
}

/**
 * The v1 static card thumbnail with hover lift (styles/card-lift.css), kept
 * for rows and lists. For a card as a physical object (tilt, light, flip,
 * view transitions) use CardObject from src/components/ui.
 */
export function CardArt({ card, size = 'md', className }: { card: CardLike; size?: keyof typeof SIZES; className?: string }) {
  return (
    <div aria-hidden data-size={size} className={cn('pm-card-slot aspect-[1.586] shrink-0', SIZES[size], className)}>
      <div className="pm-card">
        <div className="pm-card__face">
          <CardFace card={{ slug: card.slug, name: card.name, bankSlug: card.bankSlug, bankName: card.bank, art: card.art }} />
          <span className="pm-card__sheen" />
        </div>
      </div>
    </div>
  )
}
