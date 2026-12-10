import { bankStats, changeDates, type DataIndex } from '@/lib/guide/calc'
import { formatDate, formatNumber } from '@/lib/guide/calc/format'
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
  return { kicker: 'India', title: 'What your card points can become, within every cap', line: siteFacts(index) }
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
    card: card.art ? `/card-art/${slug}.svg` : null,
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
  const bank = index.bank(slug)
  if (!bank) return null
  const s = bankStats(index, slug)
  return {
    kicker: 'Bank',
    title: `${bank.name} cards and where their points go`,
    line: `${plural(s.cardsThatTransfer, 'card')} that transfer, to ${plural(s.programmes, 'programme')}.`,
  }
}

export function guideOg(guide: { title: string; category: string } | null): OgInput | null {
  return guide ? { kicker: guide.category, title: guide.title } : null
}

export function changesOg(index: DataIndex): OgInput {
  const dates = changeDates(index, index.cards.map((c) => c.slug))
  const cards = index.cards.filter((c) => changeDates(index, [c.slug]).length > 0).length
  return {
    kicker: 'Announced changes',
    title: 'What is changing, and when',
    line: dates.length > 0 ? `${plural(cards, 'card')} with an announced rate change, from ${formatDate(dates[0])}.` : 'No announced rate change right now.',
  }
}

export const INDEX_OG = {
  cards: (index: DataIndex): OgInput => ({ kicker: 'Cards', title: 'Every card, and where its points can go', line: `${plural(index.cards.length, 'card')} from ${plural(index.banks.length, 'bank')}.` }),
  programmes: (index: DataIndex): OgInput => ({
    kicker: 'Programmes',
    title: 'Every airline and hotel programme Indian cards reach',
    line: `${plural(index.programmes.filter((p) => p.kind === 'airline').length, 'airline')} and ${plural(index.programmes.filter((p) => p.kind === 'hotel').length, 'hotel')}.`,
  }),
  banks: (index: DataIndex): OgInput => ({ kicker: 'Banks', title: 'Banks and their transfer partners', line: `${plural(index.banks.length, 'bank')}, ${plural(index.cards.length, 'card')}.` }),
  guides: (count: number): OgInput => ({ kicker: 'Guides', title: 'Short answers, worked out from the data', line: `${plural(count, 'guide')}.` }),
  compare: (): OgInput => ({ kicker: 'Compare', title: 'Two or three cards, side by side', line: 'Programme by programme, within every cap.' }),
  howWeCheck: (index: DataIndex): OgInput => ({ kicker: 'How we check', title: 'Confirmed, reported, unconfirmed', line: `Rates checked ${formatDate(index.data.checkedOn)}. Terms change; check your bank before you transfer.` }),
  wallet: (): OgInput => ({
    kicker: 'Wallet',
    title: 'Your wallet, read',
    line: 'Your cards, and what they reach together within every cap. Kept in your browser, shared by link.',
    art: { kind: 'wallet', poster: '/art/wallet/poster-tan-leather.jpg' },
  }),
}
