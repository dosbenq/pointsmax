import Image from 'next/image'
import { cn } from './cn'
import type { Card } from '@/lib/guide/types'

const SIZES = {
  sm: 'w-14',
  md: 'w-24',
  lg: 'w-44 sm:w-56',
} as const

/** The card's art when we have it, otherwise a plain stand-in with the bank's name. */
export function CardArt({ card, size = 'md', className }: { card: Card; size?: keyof typeof SIZES; className?: string }) {
  const frame = cn('relative aspect-[1.586] shrink-0 overflow-hidden rounded-[6%/9.5%] shadow-[0_1px_2px_rgba(30,26,22,0.12),0_8px_20px_-8px_rgba(30,26,22,0.35)]', SIZES[size], className)
  if (card.art) {
    return (
      <div className={frame}>
        <Image src={card.art} alt="" fill unoptimized className="object-cover" />
      </div>
    )
  }
  return (
    <div aria-hidden className={cn(frame, 'bg-gradient-to-br from-[#4A3E33] via-[#2A231D] to-[#15110E]')}>
      <span className="absolute -right-[12%] -top-[30%] aspect-square w-[55%] rounded-full bg-white/[0.07]" />
      {size !== 'sm' ? (
        <span className={cn('absolute left-[8%] right-[8%] top-[11%] truncate font-text font-semibold uppercase tracking-[0.14em] text-white/70', size === 'md' ? 'text-[0.4375rem]' : 'text-[0.6875rem]')}>
          {card.bank}
        </span>
      ) : null}
      <span className="absolute bottom-[16%] left-[8%] h-[17%] w-[16%] rounded-[3px] bg-[#D9B77A]/60" />
    </div>
  )
}
