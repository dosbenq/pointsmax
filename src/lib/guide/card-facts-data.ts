// The card facts (fees, earning, milestones, eligibility, perks), checked once.
// Server code only: pages compute the review on the server and pass one card's
// facts to an island, so the browser never loads the whole file. The file holds
// display fields only (research/card_facts.py); the evidence stays in the bank files.
import raw from '@/data/guide/card-facts.json'
import { factsFor, parseCardFacts, rateAll, type CardFacts, type CardFactsFile, type Rating } from './calc'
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
