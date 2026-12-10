// The site search: a small index over the slim client bundle (cards,
// programmes, banks) and the guide list, and a matcher that ranks by intent
// (a programme name finds the programme first; "axis" finds Axis cards and
// the bank; "star alliance" finds the alliance's programmes). Pure.

import type { DataIndex } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { bankShortName } from '@/lib/guide/calc/read'

export type SearchKind = 'card' | 'programme' | 'alliance' | 'bank' | 'guide'

/** What the header passes down about each guide (from the server's guide model). */
export interface GuideEntry {
  slug: string
  title: string
  category: string
  picks: number
}

export interface SearchItem {
  kind: SearchKind
  /** Unique within the kind (a slug). */
  id: string
  title: string
  /** Second line: the bank, the alliance, the category. */
  sub: string
  /** The key fact, at the right: "27 programmes", "Reached by 23 cards". */
  fact: string
  href: string
  /** Lowercase words the item answers to, beyond its title. */
  terms: string
  /** Popularity, for ties and for the list before typing. */
  weight: number
  /** For the row's object: the card slug, programme slug or bank slug. */
  media: string
  /** A programme's kind, for its emblem. */
  programmeKind?: 'airline' | 'hotel'
}

export const KIND_TITLE: Record<SearchKind, string> = { card: 'Cards', programme: 'Programmes', alliance: 'Alliances and hotels', bank: 'Banks', guide: 'Guides' }

const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`

export function normalise(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
}

/** Builds the index. Cheap (about 140 items); build it once when the palette opens. */
export function buildSearchIndex(index: DataIndex, guides: GuideEntry[]): SearchItem[] {
  const items: SearchItem[] = []
  for (const c of index.cards) {
    const bank = index.bank(c.bank)?.name ?? c.bank
    const progs = new Set(index.routesForCard(c.slug).map((r) => r.programme)).size
    items.push({
      kind: 'card', id: c.slug, title: c.name, sub: bank,
      fact: progs ? plural(progs, 'programme') : 'No transfers',
      href: `/cards/${c.slug}`,
      terms: normalise(`${bank} ${bankShortName(bank)} ${c.pointsName} card credit`),
      weight: (c.featured ? 100 : 0) + progs,
      media: c.slug,
    })
  }
  for (const p of index.programmes) {
    const cards = new Set(index.routesForProgramme(p.slug).flatMap((r) => r.cards)).size
    const group = p.kind === 'hotel' ? 'Hotel programme' : p.alliance ?? 'Airline, no alliance'
    items.push({
      kind: 'programme', id: p.slug, title: p.name, sub: `${group} · ${p.operator}`,
      fact: cards ? `From ${plural(cards, 'card')}` : 'No cards yet',
      href: `/programs/${p.slug}`,
      terms: normalise(`${p.shortName} ${p.operator} ${p.alliance ?? ''} ${p.kind} ${p.kind === 'hotel' ? 'hotels' : 'airlines miles'}`),
      weight: cards,
      media: p.slug,
      programmeKind: p.kind,
    })
  }
  // The three alliances and the hotel group, as entries of their own: they open the programme wall at that group.
  const groups: { id: string; title: string; terms: string; match: (p: (typeof index.programmes)[number]) => boolean }[] = [
    { id: 'star-alliance', title: 'Star Alliance', terms: 'star alliance airlines', match: (p) => p.alliance === 'Star Alliance' },
    { id: 'oneworld', title: 'oneworld', terms: 'oneworld one world alliance airlines', match: (p) => p.alliance === 'oneworld' },
    { id: 'skyteam', title: 'SkyTeam', terms: 'skyteam sky team alliance airlines', match: (p) => p.alliance === 'SkyTeam' },
    { id: 'hotels', title: 'Hotel programmes', terms: 'hotels hotel points stays', match: (p) => p.kind === 'hotel' },
  ]
  for (const g of groups) {
    const progs = index.programmes.filter((p) => g.match(p))
    if (!progs.length) continue
    const cards = new Set(progs.flatMap((p) => index.routesForProgramme(p.slug).flatMap((r) => r.cards))).size
    items.push({
      kind: 'alliance', id: g.id, title: g.title, sub: plural(progs.length, 'programme'),
      fact: cards ? `From ${plural(cards, 'card')}` : 'No cards yet',
      href: `/programs#${g.id}`,
      terms: normalise(g.terms),
      weight: 200 + progs.length,
      media: progs[0].slug,
      programmeKind: progs[0].kind,
    })
  }
  for (const b of index.banks) {
    const cards = index.cards.filter((c) => c.bank === b.slug)
    const progs = new Set(cards.flatMap((c) => index.routesForCard(c.slug).map((r) => r.programme))).size
    items.push({
      kind: 'bank', id: b.slug, title: b.name, sub: plural(cards.length, 'card'),
      fact: progs ? `Reaches ${plural(progs, 'programme')}` : 'No transfers',
      href: `/cards#${b.slug}`,
      terms: normalise(`${bankShortName(b.name)} bank issuer`),
      weight: cards.length,
      media: cards.find((c) => c.featured)?.slug ?? cards[0]?.slug ?? '',
    })
  }
  for (const g of guides) {
    items.push({
      kind: 'guide', id: g.slug, title: g.title, sub: g.category, fact: plural(g.picks, 'pick'),
      href: `/guides/${g.slug}`, terms: normalise(`${g.category} guide`), weight: g.picks, media: g.slug,
    })
  }
  return items
}

/** How well an item answers the query; 0 when it does not. */
export function scoreItem(item: SearchItem, query: string): number {
  const q = normalise(query)
  if (!q) return 0
  const title = normalise(item.title)
  const words = title.split(' ')
  const tokens = q.split(' ')
  let score = 0
  for (const t of tokens) {
    if (words.some((w) => w === t)) score += 4
    else if (words.some((w) => w.startsWith(t))) score += 3
    else if (title.includes(t)) score += 2
    else if (item.terms.split(' ').some((w) => w.startsWith(t))) score += 1.5
    else return 0
  }
  if (title === q) score += 8
  else if (title.startsWith(q)) score += 4
  else if (title.replace(/ /g, '').includes(q.replace(/ /g, ''))) score += 1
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
  /** Matches not shown. */
  more: number
}

/** Matches grouped by kind, the group with the best match first, `limit` per group. */
export function searchIndex(items: SearchItem[], query: string, limit = 5): ResultGroup[] {
  let scored = items.map((item) => ({ item, score: scoreItem(item, query) })).filter((s) => s.score > 0)
  if (scored.length === 0) scored = items.map((item) => ({ item, score: subsequence(item, query) })).filter((s) => s.score > 0)
  const kinds: SearchKind[] = ['card', 'programme', 'alliance', 'bank', 'guide']
  const best = new Map<SearchKind, number>()
  const groups = kinds.map((kind): ResultGroup => {
    const list = scored.filter((s) => s.item.kind === kind).sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
    best.set(kind, list[0]?.score ?? 0)
    return { kind, title: KIND_TITLE[kind], items: list.slice(0, limit).map((s) => s.item), more: Math.max(0, list.length - limit) }
  })
  return groups.filter((g) => g.items.length > 0).sort((a, b) => (best.get(b.kind) ?? 0) - (best.get(a.kind) ?? 0))
}

/** Before typing: the cards and programmes most people look for. */
export function popular(items: SearchItem[], n = 4): ResultGroup[] {
  const top = (kind: SearchKind) => items.filter((i) => i.kind === kind).sort((a, b) => b.weight - a.weight || a.title.localeCompare(b.title)).slice(0, n)
  return [
    { kind: 'card' as const, title: 'Popular cards', items: top('card'), more: 0 },
    { kind: 'programme' as const, title: 'Popular programmes', items: top('programme'), more: 0 },
  ].filter((g) => g.items.length > 0)
}

export const RECENT_KEY = 'pm.search.recent'
export const RECENT_MAX = 5

/** "card:axis-atlas" keys, most recent first, without repeats. */
export function pushRecent(list: string[], key: string): string[] {
  return [key, ...list.filter((k) => k !== key)].slice(0, RECENT_MAX)
}

export function itemKey(item: Pick<SearchItem, 'kind' | 'id'>): string {
  return `${item.kind}:${item.id}`
}
