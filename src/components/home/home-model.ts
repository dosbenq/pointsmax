// The home page's reading sections, computed from the data. Pure.

import { transfer, type ClientCard, type ClientProgramme, type DataIndex, type Tier } from '@/lib/guide/calc'
import { accentGroup, type AccentGroup } from '@/lib/guide/accents'
import { GROUP_ORDER, GROUP_TITLE } from './instrument-model'

export interface ChangeExample {
  card: ClientCard
  programme: ClientProgramme
  before: number
  after: number
  /** Routes on the card whose terms change on the date. */
  routes: number
}

export interface ChangeSoon {
  date: string
  cards: ClientCard[]
  /** Per card: the route that loses most, for `points`. */
  examples: ChangeExample[]
}

/**
 * The next date on which announced transfer changes take effect (after
 * `today`), the cards they touch, and per card the route that loses the most
 * for `points` (both figures from transfer()). Null when nothing is announced.
 */
export function nextChange(index: DataIndex, today: string, points: number): ChangeSoon | null {
  const notices = index.data.notices.filter((n) => n.kind === 'transfer' && n.effective > today).sort((a, b) => a.effective.localeCompare(b.effective))
  const date = notices[0]?.effective
  if (!date) return null
  const slugs = [...new Set(notices.filter((n) => n.effective === date).flatMap((n) => n.cards))]
  const cards = slugs.map((s) => index.card(s)).filter((c): c is ClientCard => c !== undefined)
  const examples = cards.flatMap((card): ChangeExample[] => {
    const changing = index.routesForCard(card.slug).filter((r) => r.change && r.change.effective === date)
    let best: ChangeExample | null = null
    for (const r of changing) {
      const a = transfer(index, card.slug, r.programme, points)
      const b = transfer(index, card.slug, r.programme, points, date)
      const programme = index.programme(r.programme)
      if (a.status !== 'ok' || b.status !== 'ok' || !programme) continue
      if (a.miles <= 0) continue
      // The steepest cut (as a share of what arrives today), then the bigger one, then by name.
      const share = (x: ChangeExample | { before: number; after: number }) => (x.before - x.after) / x.before
      const cand = { before: a.miles, after: b.miles }
      const better = !best
        || share(cand) > share(best)
        || (share(cand) === share(best) && (cand.before - cand.after > best.before - best.after
          || (cand.before - cand.after === best.before - best.after && programme.name.localeCompare(best.programme.name) < 0)))
      if (better) {
        best = { card, programme, before: a.miles, after: b.miles, routes: changing.length }
      }
    }
    return best ? [best] : []
  })
  return { date, cards, examples }
}

export interface CardWallGroup {
  bank: string
  name: string
  total: number
  cards: { card: ClientCard; programmes: number }[]
}

/** Cards grouped by bank for the "pick your card" wall: the cards most people hold first, a few per bank. */
export function cardWall(index: DataIndex, perBank = 3): CardWallGroup[] {
  return index.banks.map((b) => {
    const all = index.cards.filter((c) => c.bank === b.slug).map((card) => ({ card, programmes: new Set(index.routesForCard(card.slug).map((r) => r.programme)).size }))
    const sorted = [...all].sort((x, y) => Number(y.card.featured) - Number(x.card.featured) || y.programmes - x.programmes || x.card.name.localeCompare(y.card.name))
    return { bank: b.slug, name: b.name, total: all.length, cards: sorted.slice(0, perBank) }
  }).filter((g) => g.cards.length > 0)
}

export interface ProgrammeWallGroup {
  id: AccentGroup
  title: string
  items: { programme: ClientProgramme; cards: number }[]
}

/** Every programme, grouped by alliance and hotels, each with how many cards reach it. */
export function programmeWall(index: DataIndex): ProgrammeWallGroup[] {
  return GROUP_ORDER.map((id) => ({
    id,
    title: GROUP_TITLE[id],
    items: index.programmes
      .filter((p) => accentGroup(p) === id)
      .map((programme) => ({ programme, cards: new Set(index.routesForProgramme(programme.slug).flatMap((r) => r.cards)).size }))
      .sort((a, b) => b.cards - a.cards || a.programme.name.localeCompare(b.programme.name)),
  })).filter((g) => g.items.length > 0)
}

/** Card-to-programme routes by tier, for the "how we check" strip. */
export function routeCounts(index: DataIndex): Record<Tier, number> & { total: number } {
  const out = { confirmed: 0, reported: 0, unconfirmed: 0, total: 0 }
  for (const r of index.data.routes) {
    out[r.tier] += r.cards.length
    out.total += r.cards.length
  }
  return out
}
