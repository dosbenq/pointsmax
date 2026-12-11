// Types and checks for the card facts (src/data/guide/card-facts.json, written by
// research/card_facts.py): fees, earning, milestones, eligibility and perks.
// Display fields only; the evidence stays in the bank files.

import type { Tier } from './types'

export interface FeeAmount {
  /** Whole rupees. */
  amount: number
  /** Null when the bank does not say whether GST is added. */
  plusGst: boolean | null
}

export interface FeeWaiver {
  /** Spend in a year that waives the renewal fee; null when the waiver is not spend-based (see `text`). */
  spend: number | null
  /** Our own words for a waiver that is not spend-based. */
  text: string | null
  tier: Tier
}

export interface CardFees {
  tier: Tier
  joining: FeeAmount | null
  annual: FeeAmount | null
  waiver: FeeWaiver | null
}

/** "5 points per Rs 150", or a percentage back. `upTo`: the bank says "up to". */
export interface EarnRate {
  points: number | null
  perRupees: number | null
  percentBack: number | null
  upTo: boolean
}

export interface AcceleratedRate extends EarnRate {
  where: string
  /** The limit on the higher rate, in plain words, or null. */
  limit: string | null
}

/** What the bank says one point is worth for one kind of redemption. */
export interface PointValue {
  use: string
  rupeesPerPoint: number
  upTo: boolean
}

export interface CardEarn {
  tier: Tier
  /** Null when unconfirmed or not stated. */
  base: EarnRate | null
  accelerated: AcceleratedRate[]
  excluded: string[]
  limits: string | null
  values: PointValue[]
}

/** year/quarter/month milestones are counted in the yearly picture; once and other are only listed. */
export type MilestonePeriod = 'year' | 'quarter' | 'month' | 'once' | 'other'

export interface Milestone {
  spend: number | null
  period: MilestonePeriod
  reward: string | null
  /** Points the milestone adds, when the reward is a number of the card's points. */
  bonusPoints: number | null
  tier: Tier
}

export interface CardEligibility {
  tier: Tier
  inviteOnly: boolean | null
  age: { min: number | null; max: number | null; maxSelfEmployed: number | null } | null
  income: { salariedMonthly: number | null; salariedAnnual: number | null; selfEmployedItr: number | null; selfEmployedNet: number | null } | null
  /** Other rules, in our words. */
  note: string | null
}

export interface CardPerks {
  tier: Tier
  loungeDomestic: string | null
  loungeInternational: string | null
  forexMarkup: number | null
  other: string[]
}

export interface Caution {
  kind: 'paused' | 'keep' | 'earn-change'
  tier: Tier
  text: string
}

export interface CardFacts {
  card: string
  fees: CardFees | null
  earn: CardEarn | null
  milestones: Milestone[]
  eligibility: CardEligibility | null
  perks: CardPerks | null
  /** The programme whose own currency the card earns (a co-brand card), or null. */
  direct: string | null
  cautions: Caution[]
}

export interface CardFactsFile {
  schema: 1
  checkedOn: string | null
  cards: CardFacts[]
}

export class CardFactsError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CardFactsError'
  }
}

const TIERS = new Set<Tier>(['confirmed', 'reported', 'unconfirmed'])
const PERIODS = new Set<MilestonePeriod>(['year', 'quarter', 'month', 'once', 'other'])

function fail(message: string): never {
  throw new CardFactsError(`card-facts.json: ${message}`)
}

const whole = (n: unknown) => n === null || (Number.isInteger(n) && (n as number) >= 0)

/** Checks the shape the calculations rely on; throws on anything that would make a figure wrong. */
export function parseCardFacts(raw: unknown, cardSlugs: Iterable<string>): CardFactsFile {
  const f = raw as CardFactsFile
  if (!f || typeof f !== 'object' || f.schema !== 1 || !Array.isArray(f.cards)) fail('unknown schema')
  const known = new Set(cardSlugs)
  const seen = new Set<string>()
  for (const c of f.cards) {
    if (!known.has(c.card)) fail(`unknown card ${c.card}`)
    if (seen.has(c.card)) fail(`${c.card} twice`)
    seen.add(c.card)
    for (const block of [c.fees, c.earn, c.eligibility, c.perks]) if (block && !TIERS.has(block.tier)) fail(`${c.card}: tier ${block.tier}`)
    if (c.fees) {
      for (const fee of [c.fees.joining, c.fees.annual]) if (fee && !whole(fee.amount)) fail(`${c.card}: fee ${fee.amount}`)
      if (c.fees.waiver && !whole(c.fees.waiver.spend)) fail(`${c.card}: waiver ${c.fees.waiver.spend}`)
    }
    if (c.earn) {
      if (c.earn.tier === 'unconfirmed' && c.earn.base) fail(`${c.card}: an unconfirmed earn block with a rate`)
      for (const r of [c.earn.base, ...c.earn.accelerated]) {
        if (!r) continue
        if (r.points !== null && r.perRupees === null) fail(`${c.card}: points without per_rupees`)
        if (r.points !== null && !(r.points > 0)) fail(`${c.card}: points ${r.points}`)
        if (r.perRupees !== null && !(Number.isInteger(r.perRupees) && r.perRupees > 0)) fail(`${c.card}: per_rupees ${r.perRupees}`)
      }
      for (const v of c.earn.values) if (!(v.rupeesPerPoint > 0)) fail(`${c.card}: point value ${v.rupeesPerPoint}`)
    }
    for (const m of c.milestones) {
      if (!PERIODS.has(m.period)) fail(`${c.card}: milestone period ${m.period}`)
      if (!whole(m.spend) || !whole(m.bonusPoints)) fail(`${c.card}: milestone figures`)
    }
  }
  return f
}

/** The facts for one card, or null. */
export function factsFor(file: CardFactsFile, card: string): CardFacts | null {
  return file.cards.find((c) => c.card === card) ?? null
}
