import { cn } from './cn'
import type { Card } from '@/lib/guide/types'

const SIZES = {
  sm: 'w-14',
  md: 'w-24',
  lg: 'w-44 sm:w-56',
} as const

// A plain colour per bank, so cards from one bank read as a family. These are
// stand-ins, not pictures of the real cards.
const BANK_TONES: Record<string, string> = {
  hdfc: 'from-[#22375A] via-[#132643] to-[#0A1528]',
  axis: 'from-[#7B2343] via-[#55152D] to-[#2E0A18]',
  'amex-india': 'from-[#71808C] via-[#4A5662] to-[#2A333C]',
  'sbi-card': 'from-[#1D5B78] via-[#123F55] to-[#0A2433]',
  kotak: 'from-[#9E2A35] via-[#6E1822] to-[#3A0B11]',
  icici: 'from-[#8E4A22] via-[#633013] to-[#351707]',
}
const DEFAULT_TONE = 'from-[#4A3E33] via-[#2A231D] to-[#15110E]'

/** A stand-in card in the bank's colour, with the bank and card name. */
export function CardArt({ card, size = 'md', className }: { card: Pick<Card, 'name' | 'bank' | 'bankSlug'>; size?: keyof typeof SIZES; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'relative aspect-[1.586] shrink-0 overflow-hidden rounded-[6%/9.5%] bg-gradient-to-br shadow-[0_1px_2px_rgba(30,26,22,0.12),0_8px_20px_-8px_rgba(30,26,22,0.35)]',
        BANK_TONES[card.bankSlug] ?? DEFAULT_TONE,
        SIZES[size],
        className,
      )}
    >
      <span className="absolute -right-[12%] -top-[30%] aspect-square w-[55%] rounded-full bg-white/[0.07]" />
      {size !== 'sm' ? (
        <span className={cn('absolute left-[8%] right-[8%] top-[11%] truncate font-text font-semibold uppercase tracking-[0.14em] text-white/70', size === 'md' ? 'text-[0.4375rem]' : 'text-[0.625rem]')}>
          {card.bank}
        </span>
      ) : null}
      <span className="absolute left-[8%] top-[38%] h-[17%] w-[14%] rounded-[3px] bg-[#D9B77A]/60" />
      {size === 'lg' ? (
        <span className="absolute bottom-[10%] left-[8%] right-[8%] line-clamp-2 font-display text-[0.9375rem] leading-tight text-white/85">
          {card.name}
        </span>
      ) : null}
    </div>
  )
}
