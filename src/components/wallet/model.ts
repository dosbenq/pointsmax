// What the home page needs on top of the engine: which cards to offer first,
// the example wallet, a shared wallet from the URL, and the date the figures
// use. Pure (tested in model.test.ts); every figure still comes from
// src/lib/guide/calc.

import { changeDates, type DataIndex } from '@/lib/guide/calc'
import { EXAMPLE_POINTS, EXAMPLE_WALLET } from '@/lib/guide/client-data'
import { readSharedWallet } from '@/lib/guide/store/wallet-store'
import { MAX_POINTS, type WalletState } from '@/lib/guide/store/wallet-state'

/**
 * The cards offered on an empty wallet: the data's featured cards, taken one
 * bank at a time in the featured order, so the first row has one card from
 * every bank.
 */
export function startCards(index: DataIndex, count: number): string[] {
  const featured = index.cards.filter((c) => c.featured)
  const byBank = index.banks.map((b) => featured.filter((c) => c.bank === b.slug).map((c) => c.slug))
  const out: string[] = []
  for (let round = 0; out.length < count && byBank.some((l) => l.length > round); round++) {
    for (const list of byBank) if (list[round] && out.length < count) out.push(list[round])
  }
  return out
}

/** "Try an example": real cards, each with the example balance (labelled as an example wherever shown). */
export const EXAMPLE_STATE: WalletState = { v: 1, cards: EXAMPLE_WALLET.map((card) => ({ card, balance: EXAMPLE_POINTS })), when: 'today' }

export function isExample(state: WalletState): boolean {
  return JSON.stringify(state.cards) === JSON.stringify(EXAMPLE_STATE.cards)
}

/**
 * A wallet someone shared: ?w=... (the share link), or the older
 * ?card=<slug>&points=<n> link of the previous home page. Null when the
 * query holds neither, or nothing readable.
 */
export function sharedFromQuery(index: DataIndex, search: string): WalletState | null {
  const shared = readSharedWallet(search)
  if (shared && shared.cards.length) return shared
  const q = new URLSearchParams(search)
  const card = q.get('card')
  if (!card || !index.card(card)) return null
  const n = Number(q.get('points'))
  const balance = Number.isFinite(n) && n > 0 ? Math.min(MAX_POINTS, Math.floor(n)) : null
  const when = q.get('when')
  return { v: 1, cards: [{ card, balance }], when: when && /^\d{4}-\d{2}-\d{2}$/.test(when) ? when : 'today' }
}

/**
 * The date the figures use. "Today" is the reader's date (an ISO date, so a
 * change whose date has passed is already in force); a chosen change date
 * applies only while it is still ahead.
 */
export function effectiveWhen(chosen: WalletState['when'], today: string): string {
  return chosen !== 'today' && chosen > today ? chosen : today
}

/** Announced rate changes ahead of `today` for these cards, each with the cards it touches, soonest first. */
export function changesAhead(index: DataIndex, cards: string[], today: string): { date: string; cards: string[] }[] {
  return changeDates(index, cards)
    .filter((d) => d > today)
    .map((date) => ({ date, cards: cards.filter((c) => index.routesForCard(c).some((r) => r.change?.effective === date)) }))
}
