import { changeDates, type DataIndex } from '@/lib/guide/calc'
import { formatDate, formatNumber } from '@/lib/guide/calc/format'
import cardImages from '@/data/guide/card-images.json'
import type { OgInput } from './og'

/**
 * The words on each route type's Open Graph image, computed from the client
 * bundle (the same numbers the pages show). Nothing here is typed by hand
 * except the fixed headings of the index pages.
 */

const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`

/** Programmes a card reaches with a stated rate (unconfirmed routes give no numbers, so they do not count). */
export function reachedProgrammes(index: DataIndex, card: string): string[] {
  return [...new Set(index.routesForCard(card).filter((r) => r.tier !== 'unconfirmed').map((r) => r.programme))]
}

/** Cards that reach a programme with a stated rate. */
export function cardsReaching(index: DataIndex, programme: string): { cards: string[]; banks: string[] } {
  const routes = index.routesForProgramme(programme).filter((r) => r.tier !== 'unconfirmed')
  return { cards: [...new Set(routes.flatMap((r) => r.cards))], banks: [...new Set(routes.map((r) => r.bank))] }
}

export function siteFacts(index: DataIndex): string {
  return `${plural(index.cards.length, 'card')} from ${plural(index.banks.length, 'bank')}, ${plural(index.programmes.length, 'programme')}. Rates checked ${formatDate(index.data.checkedOn)}.`
}

export function homeOg(index: DataIndex): OgInput {
  return { kicker: 'Your wallet', title: 'See where your card points can go', line: siteFacts(index) }
}

export function cardOg(index: DataIndex, slug: string): OgInput | null {
  const card = index.card(slug)
  if (!card) return null
  const n = reachedProgrammes(index, slug).length
  const change = changeDates(index, [slug])[0]
  const reach = n > 0 ? `Reaches ${plural(n, 'airline and hotel programme')}` : 'No airline or hotel transfer we could confirm'
  return {
    kicker: index.bank(card.bank)?.name ?? 'Card',
    title: card.name,
    line: change ? `${reach}. Rates change ${formatDate(change)}.` : `${reach}.`,
    card: (cardImages as Record<string, { src: string }>)[slug]?.src ?? (card.art ? `/card-art/${slug}.svg` : null),
  }
}

export function programmeOg(index: DataIndex, slug: string): OgInput | null {
  const p = index.programme(slug)
  if (!p) return null
  const { cards, banks } = cardsReaching(index, slug)
  const kind = p.kind === 'airline' ? 'Airline' : 'Hotel'
  return {
    kicker: p.alliance ? `${kind} · ${p.alliance}` : kind,
    title: p.name,
    line: cards.length > 0 ? `${plural(cards.length, 'Indian card')} from ${plural(banks.length, 'bank')} transfer here.` : 'No Indian card we could confirm transfers here.',
  }
}

export const INDEX_OG = {
  cards: (index: DataIndex): OgInput => ({ kicker: 'Cards', title: 'Every card, and where its points can go', line: `${plural(index.cards.length, 'card')} from ${plural(index.banks.length, 'bank')}.` }),
  programmes: (index: DataIndex): OgInput => ({
    kicker: 'Programmes',
    title: 'Every airline and hotel programme Indian cards reach',
    line: `${plural(index.programmes.filter((p) => p.kind === 'airline').length, 'airline')} and ${plural(index.programmes.filter((p) => p.kind === 'hotel').length, 'hotel')}.`,
  }),
  howWeCheck: (index: DataIndex): OgInput => ({ kicker: 'How we check', title: 'Confirmed, reported, unconfirmed', line: `Rates checked ${formatDate(index.data.checkedOn)}. Terms change; check your bank before you transfer.` }),
}
