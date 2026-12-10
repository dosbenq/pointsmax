import Image from 'next/image'
import { cn } from './cn'
import type { Card } from '@/lib/guide/types'
import './styles/card-lift.css'

const SIZES = {
  sm: 'w-14',
  md: 'w-24',
  lg: 'w-56 sm:w-64 lg:w-72',
} as const

/**
 * The card's art when we have it, otherwise a plain stand-in with the bank's name.
 * Decorative: the card's name is always in the text next to it.
 * Hovering or focusing the row, link or pick that holds it lifts the card (styles/card-lift.css).
 */
export function CardArt({ card, size = 'md', className }: { card: Card; size?: keyof typeof SIZES; className?: string }) {
  return (
    <div aria-hidden data-size={size} className={cn('pm-card-slot aspect-[1.586] shrink-0', SIZES[size], className)}>
      <div className="pm-card">
        <div className="pm-card__face">
          {card.art ? (
            <Image src={card.art} alt="" fill unoptimized className="object-cover" />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#4A3E33] via-[#2A231D] to-[#15110E]">
              <span className="absolute -right-[12%] -top-[30%] aspect-square w-[55%] rounded-full bg-white/[0.07]" />
              {size !== 'sm' ? (
                <span className={cn('absolute left-[8%] right-[8%] top-[11%] truncate font-text font-semibold uppercase tracking-[0.14em] text-white/70', size === 'md' ? 'text-[0.4375rem]' : 'text-[0.6875rem]')}>
                  {card.bank}
                </span>
              ) : null}
              <span className="absolute bottom-[16%] left-[8%] h-[17%] w-[16%] rounded-[3px] bg-[#D9B77A]/60" />
            </div>
          )}
          <span className="pm-card__sheen" />
        </div>
      </div>
    </div>
  )
}
