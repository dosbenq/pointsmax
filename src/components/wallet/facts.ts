// Small readings of the engine for the wallet object and the home page's
// summary: what one card reaches, and what a wallet adds up to. Pure (tested
// in facts.test.ts); every figure is the engine's (src/lib/guide/calc).

import { walletReach, type DataIndex, type Holding, type ProgrammeReach, type When } from '@/lib/guide/calc'
import { rankReach } from '@/lib/guide/words'

export interface CardReach {
  /** Programmes this card has a rate to (confirmed or reported). */
  programmes: number
  airlines: number
  hotels: number
  /** Alliances among the airlines it reaches, in a fixed order. */
  alliances: string[]
}

const ALLIANCE_ORDER = ['Star Alliance', 'oneworld', 'SkyTeam']

/** Where one card's points can go, as counts. */
export function cardReach(index: DataIndex, card: string): CardReach {
  const slugs = new Set(index.routesForCard(card).filter((r) => r.tier !== 'unconfirmed').map((r) => r.programme))
  const progs = [...slugs].map((s) => index.programme(s)).filter((p): p is NonNullable<typeof p> => Boolean(p))
  const alliances = new Set(progs.map((p) => p.alliance).filter((a): a is string => Boolean(a)))
  return {
    programmes: progs.length,
    airlines: progs.filter((p) => p.kind === 'airline').length,
    hotels: progs.filter((p) => p.kind === 'hotel').length,
    alliances: [...ALLIANCE_ORDER.filter((a) => alliances.has(a)), ...[...alliances].filter((a) => !ALLIANCE_ORDER.includes(a)).sort()],
  }
}

export interface WalletSummary {
  cards: number
  banks: number
  /** Programmes the wallet reaches with a stated rate. */
  programmes: number
  /** The programme where the points go furthest, with what they become (null without balances). */
  best: ProgrammeReach | null
}

/** A wallet in one line: its cards, banks, reach, and the biggest figure its points make. */
export function walletSummary(index: DataIndex, holdings: Holding[], when: When = 'today'): WalletSummary {
  const cards = holdings.filter((h) => index.card(h.card))
  const reach = rankReach(walletReach(index, cards, when))
  const best = reach.find((r) => r.best && (r.miles ?? 0) > 0) ?? null
  return {
    cards: cards.length,
    banks: new Set(cards.map((h) => index.card(h.card)!.bank)).size,
    programmes: reach.filter((r) => r.best).length,
    best,
  }
}
