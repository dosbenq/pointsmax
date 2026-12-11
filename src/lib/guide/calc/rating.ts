// The PointsMax rating: how well a card turns spend into airline miles and
// hotel points. It is not a verdict on the card as a whole (no cashback,
// insurance, lounges or service). A score out of 5 to one decimal, from four
// named parts with fixed weights and fixed scales; the method is published on
// /how-we-check, computed from this file, so the page cannot drift from the code.
// A card with too few facts gets "Not rated" with the reason, never a guess.

import type { DataIndex } from './data'
import type { CardFacts, CardFactsFile } from './facts'
import { factsFor } from './facts'
import { formatLakh, formatNumber } from './format'
import { HEAVY_MONTHLY_SPEND, baseRate, byRate, feeAt, perHundredText, programmeRates, yearPicture, type ProgrammeRate } from './review'
import { changeDates } from './transfer'
import type { Tier, When } from './types'

export type RatingPartKey = 'earning' | 'reach' | 'room' | 'cost'

/** A piecewise-linear scale: [input, score] points, inputs ascending. Flat beyond both ends. */
export type Scale = readonly (readonly [number, number])[]

export const RATING = {
  /** The monthly spend the earning and cost parts are measured at. */
  referenceMonthly: 1_00_000,
  /** The monthly spend the "how much can move" part is measured at. */
  heavyMonthly: HEAVY_MONTHLY_SPEND,
  /** A reported route, or a reported earn rate, counts at this share. */
  reportedFactor: 0.85,
  /**
   * Earning is measured in the miles of the three airline alliances' programmes, so
   * every card is measured in comparable units. A point in a hotel programme, or in
   * an airline outside the alliances, counts as this share of a mile.
   */
  otherFactor: 0.5,
  /** Miles a year that score full marks for "how much can move". */
  roomYardstick: 1_00_000,
  parts: {
    earning: {
      weight: 0.45,
      label: 'Earning into miles',
      explain: 'Miles per Rs 100 at Rs 1 lakh a month, counting the milestones that spend reaches, in the card’s best programme. Alliance airlines count in full; hotel points and other airlines count at half.',
      scale: [[0, 0], [0.5, 1], [1, 2], [2, 3], [3, 4], [4.5, 5]] as Scale,
    },
    reach: {
      weight: 0.2,
      label: 'Where the points can go',
      explain: 'One point for each airline alliance reached, one for hotels, and up to one more for the number of programmes (ten or more is full marks). A rate the bank does not publish counts 0.6 of one it does.',
      scale: [[0, 0], [5, 5]] as Scale,
    },
    room: {
      weight: 0.15,
      label: 'How much can move in a year',
      explain: 'The miles a heavy spender (Rs 3 lakh a month) can move in a year to the best programme within the bank’s limits; 1,00,000 or more is full marks.',
      scale: [[0, 0], [1_00_000, 5]] as Scale,
    },
    cost: {
      weight: 0.2,
      label: 'Cost',
      explain: 'The annual fee, or nothing when Rs 1 lakh a month reaches the bank’s spend waiver.',
      scale: [[0, 5], [1000, 4.5], [5000, 3.5], [12500, 2.5], [30000, 1.5], [1_00_000, 0.5], [3_00_000, 0]] as Scale,
    },
  },
} as const

export const RATING_PART_KEYS: RatingPartKey[] = ['earning', 'reach', 'room', 'cost']

/** Reach: points for each alliance and for hotels, by the tier of the best route there. */
export const REACH_WEIGHT: Record<Exclude<Tier, 'unconfirmed'>, number> = { confirmed: 1, reported: 0.6 }
export const REACH_COUNT_FULL = 10

export function onScale(x: number, scale: Scale): number {
  if (x <= scale[0][0]) return scale[0][1]
  for (let i = 1; i < scale.length; i++) {
    const [x0, y0] = scale[i - 1]
    const [x1, y1] = scale[i]
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
  }
  return scale[scale.length - 1][1]
}

export interface RatingPart {
  key: RatingPartKey
  label: string
  weight: number
  /** 0 to 5. */
  score: number
  /** The measured input, in the part's own unit. */
  input: number
  detail: string
}

export type Rating =
  | { status: 'rated'; card: string; score: number; parts: RatingPart[]; when: When; best: ProgrammeRate | null }
  | { status: 'not-rated'; card: string; reason: string }

/** True for a programme of Star Alliance, oneworld or SkyTeam. */
export function isAllianceAirline(r: ProgrammeRate): boolean {
  return r.group === 'Star Alliance' || r.group === 'oneworld' || r.group === 'SkyTeam'
}

/** The share a route's figures count at in the rating. */
export function countShare(r: ProgrammeRate): number {
  return (r.tier === 'confirmed' ? 1 : RATING.reportedFactor) * (isAllianceAirline(r) ? 1 : RATING.otherFactor)
}

/** The date the rating reads rates at: after every announced change to the card's transfers. */
export function ratingWhen(index: DataIndex, card: string): When {
  const dates = changeDates(index, [card])
  return dates.length ? dates[dates.length - 1] : 'today'
}

/** Why a card cannot be rated, or null when it can. */
export function notRatedReason(index: DataIndex, facts: CardFacts | null, card: string): string | null {
  if (!facts || (!facts.earn && !facts.fees)) return 'We have no fee or earning facts for this card.'
  if (!facts.earn) return 'We have no earning facts for this card.'
  if (facts.earn.tier === 'unconfirmed') return 'We could not confirm how many points it earns: the bank’s own figures disagree.'
  if (!baseRate(facts)) {
    return facts.earn.base?.percentBack != null ? 'The bank states its earning as a percentage back, not as points per rupee.' : 'The bank does not state a base earning rate.'
  }
  if (!programmeRates(index, facts, card, ratingWhen(index, card)).length) return 'Its points do not move to any airline or hotel programme we can confirm.'
  if (!facts.fees || facts.fees.tier === 'unconfirmed' || !facts.fees.annual) return 'The bank does not state the annual fee.'
  return null
}

function rupees(n: number): string {
  return n >= 1_00_000 ? `Rs ${formatLakh(n)}` : `Rs ${formatNumber(n)}`
}

/** The rating of one card from its facts and its transfer routes. */
export function rateCard(index: DataIndex, facts: CardFacts | null, card: string): Rating {
  const reason = notRatedReason(index, facts, card)
  if (reason) return { status: 'not-rated', card, reason }
  const when = ratingWhen(index, card)
  const P = RATING.parts

  // Earning: miles per Rs 100 at the reference spend, milestones included, best programme, counted at its share.
  const ref = yearPicture(index, facts, card, RATING.referenceMonthly, when)!
  const lift = ref.basePoints > 0 ? ref.totalPoints / ref.basePoints : 1
  const rates = programmeRates(index, facts, card, when)
  const counted = rates.map((r) => ({ r, value: r.perHundred * lift * countShare(r) }))
    .sort((a, b) => b.value - a.value || Number(isAllianceAirline(b.r)) - Number(isAllianceAirline(a.r)) || byRate(a.r, b.r))
  const best = counted[0]
  const earning: RatingPart = {
    key: 'earning', label: P.earning.label, weight: P.earning.weight, input: best.value, score: onScale(best.value, P.earning.scale),
    // The reader sees what arrives (before the share a route counts at); the method page explains the shares.
    detail: `${perHundredText(best.r.perHundred * lift)} ${best.r.programme.kind === 'hotel' ? 'points' : 'miles'} per Rs 100 in ${best.r.programme.name}${ref.bonusPoints ? ', with milestones' : ''}${isAllianceAirline(best.r) ? '' : best.r.programme.kind === 'hotel' ? '; hotel points count at half' : '; airlines outside the alliances count at half'}`,
  }

  // Reach: alliances, hotels and the number of programmes.
  const weightOf = (t: Tier) => (t === 'unconfirmed' ? 0 : REACH_WEIGHT[t])
  const bestIn = (pick: (r: ProgrammeRate) => boolean) => rates.filter(pick).reduce((w, r) => Math.max(w, weightOf(r.tier)), 0)
  const alliances = (['Star Alliance', 'oneworld', 'SkyTeam'] as const).map((a) => bestIn((r) => r.group === a))
  const hotels = bestIn((r) => r.group === 'Hotels')
  const count = Math.min(1, rates.reduce((n, r) => n + weightOf(r.tier), 0) / REACH_COUNT_FULL)
  const reachInput = alliances.reduce((a, b) => a + b, 0) + hotels + count
  const nAlliances = alliances.filter((w) => w > 0).length
  const reach: RatingPart = {
    key: 'reach', label: P.reach.label, weight: P.reach.weight, input: reachInput, score: onScale(reachInput, P.reach.scale),
    detail: `${nAlliances === 0 ? 'No airline alliance' : nAlliances === 3 ? 'All three alliances' : `${nAlliances === 1 ? 'One' : 'Two'} of three alliances`}, ${hotels ? 'hotels' : 'no hotels'}, ${formatNumber(rates.length)} ${rates.length === 1 ? 'programme' : 'programmes'}`,
  }

  // Room: what a heavy spender can move in a year within the limits.
  const heavy = yearPicture(index, facts, card, RATING.heavyMonthly, when)!
  const moved = heavy.rows.map((row) => ({ row, value: row.miles * countShare(row.rate) })).sort((a, b) => b.value - a.value)[0]
  const roomInput = moved?.value ?? 0
  const room: RatingPart = {
    key: 'room', label: P.room.label, weight: P.room.weight, input: roomInput, score: onScale(roomInput, P.room.scale),
    detail: moved ? `${formatNumber(moved.row.miles)} ${moved.row.rate.programme.kind === 'hotel' ? 'points' : 'miles'} a year into ${moved.row.rate.programme.name} at Rs 3 lakh a month${moved.row.limitedBy ? ', cut short by a limit' : ''}` : 'Nothing can move',
  }

  // Cost: the annual fee, or nothing when the reference spend reaches the waiver.
  const fee = feeAt(facts, RATING.referenceMonthly * 12)!
  const costInput = fee.waived ? 0 : fee.annual
  const cost: RatingPart = {
    key: 'cost', label: P.cost.label, weight: P.cost.weight, input: costInput, score: onScale(costInput, P.cost.scale),
    detail: fee.annual === 0 ? 'No annual fee' : fee.waived ? `${rupees(fee.annual)} a year, waived at ${rupees(fee.waiverSpend!)} of spend` : `${rupees(fee.annual)} a year${fee.waiverSpend ? `, waived only at ${rupees(fee.waiverSpend)}` : ''}`,
  }

  const parts = [earning, reach, room, cost]
  const total = parts.reduce((n, p) => n + p.weight * p.score, 0)
  return { status: 'rated', card, score: Math.round(total * 10) / 10, parts, when, best: best.r }
}

export interface RatingRank {
  /** 1 for the best; cards with the same score share a place. */
  place: number
  /** Rated cards in all. */
  of: number
  /** True when another card has the same score. */
  shared: boolean
}

/** Where a rated card stands among every rated card; null when it is not rated. */
export function ratingRank(all: Rating[], card: string): RatingRank | null {
  const rated = all.filter((r): r is Extract<Rating, { status: 'rated' }> => r.status === 'rated')
  const me = rated.find((r) => r.card === card)
  if (!me) return null
  return { place: 1 + rated.filter((r) => r.score > me.score).length, of: rated.length, shared: rated.some((r) => r.card !== card && r.score === me.score) }
}

/** "1st", "2nd", "23rd", "11th". */
export function ordinal(n: number): string {
  const t = n % 100
  if (t >= 11 && t <= 13) return `${n}th`
  return `${n}${n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'}`
}

/** "4.3". */
export function scoreText(score: number): string {
  return score.toFixed(1)
}

/** Every card's rating, in the bundle's card order. */
export function rateAll(index: DataIndex, file: CardFactsFile): Rating[] {
  return index.cards.map((c) => rateCard(index, factsFor(file, c.slug), c.slug))
}

