// The card facts (fees, earning, milestones, eligibility, perks), checked once.
// Server code only: pages compute the review on the server and pass one card's
// facts to an island, so the browser never loads the whole file. The file holds
// display fields only (research/card_facts.py); the evidence stays in the bank files.
import raw from '@/data/guide/card-facts.json'
import verdictsRaw from '@/data/guide/card-verdicts.json'
import { cardBenefits, cardVerdict, factsFor, parseCardFacts, rateAll, ratingRank, type CardBenefits, type CardFacts, type CardFactsFile, type CardVerdict, type Rating, type RatingRank, type WrittenVerdict, type WrittenVerdictFile } from './calc'
import { clientData, data } from './client-data'

export const cardFactsFile: CardFactsFile = parseCardFacts(raw, clientData.cards.map((c) => c.slug))

/** One card's facts, or null. */
export function cardFacts(slug: string): CardFacts | null {
  return factsFor(cardFactsFile, slug)
}

let ratings: Map<string, Rating> | null = null

/** Every card's rating (computed once per server process). */
export function ratingOf(slug: string): Rating | undefined {
  ratings ??= new Map(rateAll(data, cardFactsFile).map((r) => [r.card, r]))
  return ratings.get(slug)
}

/** Where a card's rating stands among every rated card. */
export function rankOf(slug: string): RatingRank | null {
  ratingOf(slug)
  return ratingRank([...ratings!.values()], slug)
}

export const writtenVerdicts = verdictsRaw as WrittenVerdictFile

/** The written lines for one card, tokens still in them, or null. */
export function writtenVerdict(slug: string): WrittenVerdict | null {
  return writtenVerdicts.cards[slug] ?? null
}

/** One card's verdict: our take, pros, cons and tips, figures filled from the engine. */
export function verdictOf(slug: string): CardVerdict {
  return cardVerdict(data, cardFacts(slug), slug, writtenVerdict(slug), { allFacts: cardFactsFile.cards })
}

/** One card's benefits, as a holder would list them. */
export function benefitsOf(slug: string): CardBenefits {
  return cardBenefits(data, cardFacts(slug), slug)
}
