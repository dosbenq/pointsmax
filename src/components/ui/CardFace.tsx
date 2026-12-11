import Image from 'next/image'
import type { CSSProperties } from 'react'
import cardArt from '../guide/cardArt.json'
import cardImages from '@/data/guide/card-images.json'
import '../guide/styles/card-face.css'

type BankKey = keyof typeof cardArt.banks
type CardSpec = { bank: string; label: string; ink: 'light' | 'dark' }
const SPECS = cardArt.cards as Record<string, CardSpec>

/** The bank's own card image, processed by scripts/card-images/process.mjs. */
type CardImage = { src: string; w: number; h: number; portrait: boolean }
const IMAGES = cardImages as Record<string, CardImage>

const BANK_PATTERNS: [RegExp, BankKey][] = [
  [/hdfc/, 'hdfc'],
  [/axis/, 'axis'],
  [/amex|american-express/, 'amex'],
  [/icici/, 'icici'],
  [/kotak/, 'kotak'],
  [/sbi/, 'sbi'],
]

/** What a card face needs: from the client bundle (ClientCard + bank name) or the v1 model. */
export interface CardFaceData {
  slug: string
  name: string
  /** Bank slug ("axis") or anything containing it. */
  bankSlug: string
  /** Bank display name, used only when we have no illustration's label. */
  bankName: string
  /** Path under /public, or null for the tinted stand-in. */
  art: string | null
}

/** Which bank's tint and label to use, from the bank slug or, failing that, the card slug. */
export function bankKeyFor(card: Pick<CardFaceData, 'bankSlug' | 'slug'>): BankKey {
  const hay = `${card.bankSlug} ${card.slug}`.toLowerCase()
  return BANK_PATTERNS.find(([re]) => re.test(hay))?.[1] ?? 'other'
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** The name as printed on our illustration: the card without its bank's name around it. */
export function faceLabel(card: Pick<CardFaceData, 'slug' | 'name' | 'bankName'>): string {
  const spec = SPECS[card.slug]
  if (spec) return spec.label
  const first = card.bankName.split(/\s+/)[0]
  const stripped = card.name
    .replace(new RegExp(`^${escape(card.bankName)}\\s+|\\s+${escape(card.bankName)}$`, 'i'), '')
    .replace(new RegExp(`^${escape(first)}(\\s+Bank)?\\s+|\\s+${escape(first)}(\\s+Bank)?$`, 'i'), '')
    .trim()
  return stripped || card.name
}

/** The bank's accent colour on our illustrations (for the card back, deck edges). */
export function bankAccent(card: Pick<CardFaceData, 'bankSlug' | 'slug'>): string {
  return cardArt.banks[bankKeyFor(card)].accent
}

/** The bank's name as our illustrations print it ("HDFC Bank", "American Express"). */
export function bankLabel(card: Pick<CardFaceData, 'bankSlug' | 'slug'>): string {
  return cardArt.banks[bankKeyFor(card)].label
}

/** The bank's three tints, darkest last. */
export function bankTint(card: Pick<CardFaceData, 'bankSlug' | 'slug'>): readonly string[] {
  return cardArt.banks[bankKeyFor(card)].tint
}

/**
 * The front of a card. When we hold the bank's own image of it, that image
 * alone (no lettering, no light on top). Otherwise our illustration (or a
 * tinted stand-in) with the bank and name set in the site's type. Fills its
 * parent, which sets the size and the card's landscape aspect; a portrait
 * design sits centred at full height.
 */
export function CardFace({ card, priority = false }: { card: CardFaceData; priority?: boolean }) {
  const photo = IMAGES[card.slug]
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- already sized and compressed at build time
      <img
        src={photo.src}
        width={photo.w}
        height={photo.h}
        alt={card.name}
        decoding="async"
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        draggable={false}
        className="pm-card__photo"
        data-portrait={photo.portrait ? 'true' : undefined}
      />
    )
  }
  const bank = cardArt.banks[bankKeyFor(card)]
  const ink = SPECS[card.slug]?.ink ?? 'light'
  const tint = { '--pm-t0': bank.tint[0], '--pm-t1': bank.tint[1], '--pm-t2': bank.tint[2] } as CSSProperties
  return (
    <>
      {card.art ? (
        <Image src={card.art} alt="" fill unoptimized priority={priority} draggable={false} className="pointer-events-none select-none object-cover" />
      ) : (
        <span className="pm-card__fallback" style={tint} />
      )}
      {/* Older art files carry their own lettering; only ours and the stand-in get the name set on top. */}
      {!card.art || SPECS[card.slug] ? (
        <span className="pm-card__text" data-ink={ink}>
          <span className="pm-card__bank">{bank.label || card.bankName}</span>
          <span className="pm-card__name">{faceLabel(card)}</span>
        </span>
      ) : null}
    </>
  )
}
