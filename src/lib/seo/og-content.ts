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

export function bankOg(index: DataIndex, slug: string): OgInput | null {
  const b = index.bank(slug)
  if (!b) return null
  const cards = index.cards.filter((c) => c.bank === slug)
  const programmes = new Set(cards.flatMap((c) => reachedProgrammes(index, c.slug)))
  return {
    kicker: 'Bank',
    title: `How ${b.name} points transfer`,
    line: `${plural(cards.length, 'card')}, ${plural(programmes.size, 'airline and hotel programme')} between them.`,
  }
}

/** A guide's image: its own title and summary (already filled from the data by the guide loader). */
export function guideOg(guide: { title: string; dek: string }): OgInput {
  return { kicker: 'Guide', title: guide.title, line: guide.dek.length > 140 ? `${guide.dek.slice(0, guide.dek.lastIndexOf(' ', 137))}…` : guide.dek }
}

export const INDEX_OG = {
  cards: (index: DataIndex): OgInput => ({ kicker: 'Cards', title: 'Every card, and where its points can go', line: `${plural(index.cards.length, 'card')} from ${plural(index.banks.length, 'bank')}.` }),
  programmes: (index: DataIndex): OgInput => ({
    kicker: 'Programmes',
    title: 'Every airline and hotel programme Indian cards reach',
    line: `${plural(index.programmes.filter((p) => p.kind === 'airline').length, 'airline')} and ${plural(index.programmes.filter((p) => p.kind === 'hotel').length, 'hotel')}.`,
  }),
  compare: (index: DataIndex): OgInput => ({ kicker: 'Compare', title: 'Two or three cards, side by side', line: `Any of ${plural(index.cards.length, 'card')}: the programmes each reaches, the rate and the limit.` }),
  changes: (index: DataIndex): OgInput => {
    const dates = [...new Set(index.data.notices.map((n) => n.effective))].sort()
    return { kicker: 'Changes', title: 'What banks have announced, and when', line: dates.length ? `${plural(index.data.notices.length, 'announced change')}, the first on ${formatDate(dates[0])}.` : 'No announced change.' }
  },
  banks: (index: DataIndex): OgInput => ({ kicker: 'Banks', title: 'How each bank’s points transfer', line: `${plural(index.banks.length, 'bank')}, ${plural(index.cards.length, 'card')}.` }),
  guides: (): OgInput => ({ kicker: 'Guides', title: 'Short answers before a transfer', line: 'Every figure worked out from the banks’ terms.' }),
  howWeCheck: (index: DataIndex): OgInput => ({ kicker: 'How we check', title: 'Confirmed, reported, unconfirmed', line: `Rates checked ${formatDate(index.data.checkedOn)}. Terms change; check your bank before you transfer.` }),
}
