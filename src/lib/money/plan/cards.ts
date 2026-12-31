// The bridge between the cards and the plans: what ordinary spending on a card
// gives back in rupees, at the values its own bank prints, less its yearly fee.
// A mile is never given a rupee value (the rest of the site does not either),
// so a card whose bank states no value has none here. Pure; amounts are paise.

import type { CardFaceData } from '@/components/ui/CardFace'
import { mixEarn, type CardLimits, type Mix, type MixEarn } from './spending'

export interface CardValue {
  per100: number
  /** What the bank says one point is worth this way, in rupees. Null for cashback. */
  perPoint: number | null
  use: string
}

export interface CardBack {
  slug: string
  name: string
  face: CardFaceData
  /** Rupees back on Rs 100 of ordinary spending, at the best and the plainest value the bank prints. */
  best: CardValue
  plain: CardValue | null
  /** The yearly fee with GST, in paise. Null when the bank states none. */
  fee: number | null
  /** Spend this in a year, in paise, and the fee is not charged. */
  waivedAt: number | null
  limits: CardLimits
  /** The bank's own list of what earns nothing. */
  excluded: string[]
}

export interface CardYear {
  /** Points at the bank's value, over a year. */
  back: number
  fee: number
  waived: boolean
  /** back − fee. */
  net: number
  /** A twelfth of it, never below nothing. */
  monthly: number
}

/** How a card values its points: the most they fetch, or the plainest way to use them. */
export const cardValue = (card: CardBack, use: 'best' | 'plain'): CardValue => (use === 'plain' ? card.plain : card.best) ?? card.best

/** What a month like this earns on a card, kind by kind. */
export function cardMonth(card: CardBack, mix: Mix, use: 'best' | 'plain'): MixEarn {
  const v = cardValue(card, use)
  return mixEarn(mix, card.limits, v.per100, v.perPoint ?? 1)
}

/** A year of the same month. Only spending that earns is counted towards waiving the fee, to stay on the careful side. */
export function cardYear(card: CardBack, mix: Mix, use: 'best' | 'plain'): CardYear {
  const month = cardMonth(card, mix, use)
  const back = Math.round(month.back * 12)
  const waived = card.waivedAt !== null && month.earning * 12 >= card.waivedAt
  const fee = waived ? 0 : (card.fee ?? 0)
  return { back, fee, waived, net: back - fee, monthly: Math.max(0, Math.round((back - fee) / 12)) }
}

/** What a card balance costs when it is carried for a year, at a monthly rate with GST on the interest. */
export function carriedFor(balance: number, monthlyRate: number, months = 12): number {
  return Math.round(balance * ((1 + monthlyRate * 1.18) ** months - 1))
}
