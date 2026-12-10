import Image from 'next/image'
import type { CSSProperties } from 'react'
import { cn } from './cn'
import type { Card } from '@/lib/guide/types'
import cardArt from './cardArt.json'
import './styles/card-lift.css'
import './styles/card-face.css'

const SIZES = {
  sm: 'w-14',
  md: 'w-24',
  lg: 'w-56 sm:w-64 lg:w-72',
} as const

type BankKey = keyof typeof cardArt.banks
type CardSpec = { bank: string; label: string; ink: 'light' | 'dark' }
const SPECS = cardArt.cards as Record<string, CardSpec>

const BANK_PATTERNS: [RegExp, BankKey][] = [
  [/hdfc/, 'hdfc'],
  [/axis/, 'axis'],
  [/amex|american-express/, 'amex'],
  [/icici/, 'icici'],
  [/kotak/, 'kotak'],
  [/sbi/, 'sbi'],
]

/** Which bank's tint and label to use, from the bank slug or, failing that, the card slug. */
export function bankKeyFor(card: Pick<Card, 'bankSlug' | 'slug'>): BankKey {
  const hay = `${card.bankSlug} ${card.slug}`.toLowerCase()
  return BANK_PATTERNS.find(([re]) => re.test(hay))?.[1] ?? 'other'
}

/** The name as printed on our illustration: the card without its bank's name around it. */
export function faceLabel(card: Pick<Card, 'slug' | 'name' | 'bank'>): string {
  const spec = SPECS[card.slug]
  if (spec) return spec.label
  const first = card.bank.split(/\s+/)[0]
  const stripped = card.name
    .replace(new RegExp(`^${escape(card.bank)}\\s+|\\s+${escape(card.bank)}$`, 'i'), '')
    .replace(new RegExp(`^${escape(first)}(\\s+Bank)?\\s+|\\s+${escape(first)}(\\s+Bank)?$`, 'i'), '')
    .trim()
  return stripped || card.name
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * The card as a small illustration of our own: its colour and finish, the bank
 * and the card name in the site's type. Cards without an illustration get a
 * stand-in tinted for their bank. Decorative: the name is always in the text
 * next to it. Hovering or focusing what holds it lifts the card (styles/card-lift.css).
 */
export function CardArt({ card, size = 'md', className }: { card: Pick<Card, 'slug' | 'name' | 'bank' | 'bankSlug' | 'art'>; size?: keyof typeof SIZES; className?: string }) {
  const bank = cardArt.banks[bankKeyFor(card)]
  const ink = SPECS[card.slug]?.ink ?? 'light'
  const tint = { '--pm-t0': bank.tint[0], '--pm-t1': bank.tint[1], '--pm-t2': bank.tint[2] } as CSSProperties
  return (
    <div aria-hidden data-size={size} className={cn('pm-card-slot aspect-[1.586] shrink-0', SIZES[size], className)}>
      <div className="pm-card">
        <div className="pm-card__face">
          {card.art ? (
            <Image src={card.art} alt="" fill unoptimized className="object-cover" />
          ) : (
            <span className="pm-card__fallback" style={tint} />
          )}
          {/* Older art files carry their own lettering; only ours and the stand-in get the name set on top. */}
          {!card.art || SPECS[card.slug] ? (
            <span className="pm-card__text" data-ink={ink}>
              <span className="pm-card__bank">{bank.label || card.bank}</span>
              <span className="pm-card__name">{faceLabel(card)}</span>
            </span>
          ) : null}
          <span className="pm-card__sheen" />
        </div>
      </div>
    </div>
  )
}
