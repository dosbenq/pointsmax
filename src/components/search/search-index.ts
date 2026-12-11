// The site search: a small index over the slim client bundle (cards,
// programmes, banks) and the news headlines, and a matcher that ranks by intent
// (a programme name finds the programme first; "axis" finds Axis cards and
// the bank). Pure; tested in search.test.ts. Loaded only when the search
// dialog opens.

import type { DataIndex } from '@/lib/guide/calc'
import { formatDate, formatNumber } from '@/lib/guide/calc/format'
import { bankShortName } from '@/lib/guide/calc/read'
import { allianceLabel } from '@/lib/guide/words'

export type SearchKind = 'card' | 'programme' | 'bank' | 'news'

/** A news item as the search needs it (src/components/news: announced changes and dated news). */
export interface NewsEntry {
  id: string
  headline: string
  date: string
  cards: string[]
}

export interface SearchItem {
  kind: SearchKind
  /** Unique within the kind (a slug). */
  id: string
  title: string
  /** Second line: the bank and points, the alliance, the number of cards. */
  sub: string
  href: string
  /** Lowercase words the item answers to, beyond its title. */
  terms: string
  /** Popularity, for ties and for the list before typing. */
  weight: number
}

export const KIND_TITLE: Record<SearchKind, string> = { card: 'Cards', programme: 'Programmes', bank: 'Banks', news: 'News' }

const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`

export function normalise(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
}

/** Builds the index (about 110 items). */
export function buildSearchIndex(index: DataIndex, news: NewsEntry[]): SearchItem[] {
  const items: SearchItem[] = []
  for (const c of index.cards) {
    const bank = index.bank(c.bank)?.name ?? c.bank
    const progs = new Set(index.routesForCard(c.slug).filter((r) => r.tier !== 'unconfirmed').map((r) => r.programme)).size
    items.push({
      kind: 'card', id: c.slug, title: c.name, sub: `${bankShortName(bank)} · ${c.pointsName}`,
      href: `/cards/${c.slug}`,
      terms: normalise(`${c.shortName} ${bank} ${bankShortName(bank)} ${c.pointsName} card credit`),
      weight: (c.featured ? 100 : 0) + progs,
    })
  }
  for (const p of index.programmes) {
    const cards = new Set(index.routesForProgramme(p.slug).filter((r) => r.tier !== 'unconfirmed').flatMap((r) => r.cards)).size
    items.push({
      kind: 'programme', id: p.slug, title: p.name, sub: `${allianceLabel(p)} · ${cards ? `from ${plural(cards, 'card')}` : 'not confirmed'}`,
      href: `/programs/${p.slug}`,
      terms: normalise(`${p.shortName} ${p.operator} ${p.alliance ?? ''} ${p.kind} ${p.kind === 'hotel' ? 'hotels' : 'airlines miles'}`),
      weight: cards,
    })
  }
  for (const b of index.banks) {
    const cards = index.cards.filter((c) => c.bank === b.slug)
    items.push({
      kind: 'bank', id: b.slug, title: b.name, sub: plural(cards.length, 'card'),
      href: `/banks/${b.slug}`,
      terms: normalise(`${bankShortName(b.name)} bank issuer ${[...new Set(cards.map((c) => c.pointsName))].join(' ')}`),
      weight: cards.length,
    })
  }
  for (const n of news) {
    const cards = n.cards.map((c) => index.card(c)?.shortName ?? '').join(' ')
    items.push({ kind: 'news', id: n.id, title: n.headline, sub: `News · ${formatDate(n.date)}`, href: `/news#${n.id}`, terms: normalise(`news change ${cards}`), weight: 0 })
  }
  return items
}

/** How well an item answers the query; 0 when it does not. */
export function scoreItem(item: SearchItem, query: string): number {
  const q = normalise(query)
  if (!q) return 0
  const title = normalise(item.title)
  const words = title.split(' ')
  const terms = item.terms.split(' ')
  let score = 0
  for (const t of q.split(' ')) {
    if (words.some((w) => w === t)) score += 4
    else if (words.some((w) => w.startsWith(t))) score += 3
    else if (title.includes(t)) score += 2
    else if (terms.some((w) => w.startsWith(t))) score += 1.5
    else return 0
  }
  if (title === q) score += 8
  else if (title.startsWith(q)) score += 4
  return score + Math.min(item.weight, 150) / 1000
}

/** Letters of the query in order (for typos such as "krisflyr"); a weak match used only when nothing else matches. */
function subsequence(item: SearchItem, query: string): number {
  const q = normalise(query).replace(/ /g, '')
  const t = normalise(item.title).replace(/ /g, '')
  if (q.length < 3) return 0
  let i = 0
  for (const ch of t) if (ch === q[i]) i++
  return i === q.length ? 0.5 + Math.min(item.weight, 150) / 1000 : 0
}

export interface ResultGroup {
  kind: SearchKind
  title: string
  items: SearchItem[]
}

/** Matches grouped by kind, the group with the best match first, `limit` per group. */
export function search(items: SearchItem[], query: string, limit = 5): ResultGroup[] {
  let scored = items.map((item) => ({ item, score: scoreItem(item, query) })).filter((s) => s.score > 0)
  if (scored.length === 0) scored = items.map((item) => ({ item, score: subsequence(item, query) })).filter((s) => s.score > 0)
  const kinds: SearchKind[] = ['card', 'programme', 'bank', 'news']
  const best = new Map<SearchKind, number>()
  const groups = kinds.map((kind): ResultGroup => {
    const list = scored.filter((s) => s.item.kind === kind).sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
    best.set(kind, list[0]?.score ?? 0)
    return { kind, title: KIND_TITLE[kind], items: list.slice(0, limit).map((s) => s.item) }
  })
  return groups.filter((g) => g.items.length > 0).sort((a, b) => (best.get(b.kind) ?? 0) - (best.get(a.kind) ?? 0))
}

/** Before typing: the cards and programmes most people look for. */
export function popular(items: SearchItem[], n = 4): ResultGroup[] {
  const top = (kind: SearchKind) => items.filter((i) => i.kind === kind).sort((a, b) => b.weight - a.weight || a.title.localeCompare(b.title)).slice(0, n)
  return [
    { kind: 'card' as const, title: 'Popular cards', items: top('card') },
    { kind: 'programme' as const, title: 'Popular programmes', items: top('programme') },
  ].filter((g) => g.items.length > 0)
}
