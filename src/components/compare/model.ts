// Two or three cards side by side: every fact the compare page shows, from
// the engine. The summary sentences are built from the same rows as the
// table (better, only, together), so the words cannot disagree with the
// figures. Pure: the data index is passed in. Tested in compare.test.ts.

import {
  formatNumber, numberWord, overlap, perPoint, reachCount, transfer,
  type ClientProgramme, type DataIndex, type Ratio, type Tier, type TransferStatus, type When,
} from '@/lib/guide/calc'
import { limitTerms } from '@/lib/guide/words'

export const MAX_CARDS = 3

export type GroupName = 'Star Alliance' | 'oneworld' | 'SkyTeam' | 'Other airlines' | 'Hotels'
export const GROUP_ORDER: GroupName[] = ['Star Alliance', 'oneworld', 'SkyTeam', 'Other airlines', 'Hotels']

export function groupOf(p: Pick<ClientProgramme, 'kind' | 'alliance'>): GroupName {
  if (p.kind === 'hotel') return 'Hotels'
  return p.alliance === 'Star Alliance' || p.alliance === 'oneworld' || p.alliance === 'SkyTeam' ? p.alliance : 'Other airlines'
}

/** The cards named in `?cards=a,b,c`: known, unique, at most three, in order. */
export function cardsFromSearch(index: DataIndex, search: string): string[] {
  const raw = new URLSearchParams(search).get('cards') ?? ''
  return raw.split(',').map((s) => s.trim()).filter((s, i, all) => s && index.card(s) && all.indexOf(s) === i).slice(0, MAX_CARDS)
}

/** "?cards=a,b" for a list of cards ('' for none). */
export function searchFor(cards: string[]): string {
  return cards.length ? `?cards=${cards.join(',')}` : ''
}

export interface Cell {
  card: string
  status: TransferStatus
  tier: Tier | null
  ratio: Ratio | null
  /** The route's limit in plain words, or null when it has no rate on this date. */
  limit: string | null
  /** What the card's points become here, within every limit; null when no points are entered for the card. */
  miles: number | null
}

export interface Row {
  programme: ClientProgramme
  group: GroupName
  cells: Cell[]
  /** The card that does better here, only where the cards differ (see decide()). */
  better: string | null
  /** Set when exactly one card reaches the programme. */
  only: string | null
  /** True when the larger figure rests on a reported rate against a confirmed one at the same rate: no "better" shown. */
  held: boolean
}

/**
 * Which card does better in one programme. Only cards with a rate take part.
 * With points on every card, the most miles wins; otherwise the better rate.
 * At an equal figure a confirmed rate beats a reported one; a tie is no win;
 * a reported route never wins over a confirmed one at the same rate (even
 * when its limit lets more through). A single card with a rate is an "only"
 * route when no other card reaches the programme at all.
 */
export function decide(cells: Cell[], byMiles: boolean): { better: string | null; only: string | null; held: boolean } {
  const live = cells.filter((c) => c.status === 'ok' && c.ratio)
  // "Only" means no other card reaches it at all; a card left without a stated rate by a change still reaches it.
  const reaching = cells.filter((c) => c.status === 'ok' || c.status === 'unclear')
  if (live.length === 1 && reaching.length === 1 && cells.length > 1) return { better: null, only: live[0].card, held: false }
  if (live.length < 2) return { better: null, only: null, held: false }
  const value = (c: Cell) => (byMiles ? c.miles ?? 0 : perPoint(c.ratio!))
  const max = Math.max(...live.map(value))
  if (max <= 0) return { better: null, only: null, held: false }
  const top = live.filter((c) => value(c) === max)
  let pick: Cell | null = null
  if (top.length === 1) pick = top[0]
  else {
    const confirmed = top.filter((c) => c.tier === 'confirmed')
    pick = confirmed.length === 1 && top.length > 1 ? confirmed[0] : null
  }
  if (!pick) return { better: null, only: null, held: false }
  const same = (a: Ratio, b: Ratio) => a[0] * b[1] === a[1] * b[0]
  if (pick.tier === 'reported' && live.some((c) => c !== pick && c.tier === 'confirmed' && same(c.ratio!, pick!.ratio!))) return { better: null, only: null, held: true }
  return { better: pick.card, only: null, held: false }
}

export interface CardSide {
  card: string
  /** Programmes reached with a rate (or left without a stated rate by an announced change). */
  reached: string[]
  /** Reached programmes per group, in GROUP_ORDER, groups with none left out. */
  groups: { group: GroupName; count: number }[]
  /** Programmes where this card does better. */
  better: number
  /** Programmes only this card reaches. */
  only: string[]
  /** The limit most of the card's programmes share (the table shows a cell's limit only where it differs), or null. */
  usualLimit: string | null
}

export interface Comparison {
  cards: string[]
  /** True when every card has points: "better" compares miles, not rates. */
  byMiles: boolean
  rows: Row[]
  sides: CardSide[]
  /** Programmes every card reaches. */
  shared: string[]
  /** Programmes at least one card reaches. */
  union: string[]
  summary: string[]
}

/** The most common non-null value, when it covers at least two entries. */
function usual(values: (string | null)[]): string | null {
  const counts = new Map<string, number>()
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  return top && top[1] >= 2 ? top[0] : null
}

const reaches = (c: Cell) => c.status === 'ok' || c.status === 'unclear'

/** The comparison of `cards` (unknown and repeated ones dropped, at most three), with each card's points where entered. */
export function compareCards(index: DataIndex, cards: string[], points: Record<string, number | null> = {}, when: When = 'today'): Comparison {
  const list = cards.filter((c, i) => index.card(c) && cards.indexOf(c) === i).slice(0, MAX_CARDS)
  const byMiles = list.length > 0 && list.every((c) => (points[c] ?? 0) > 0)
  const rows: Row[] = index.programmes
    .filter((p) => list.some((c) => index.route(c, p.slug)))
    .map((p) => {
      const cells = list.map((card): Cell => {
        const route = index.route(card, p.slug)
        const n = points[card] ?? 0
        const r = transfer(index, card, p.slug, Math.max(n, 1), when)
        return {
          card,
          status: r.status,
          tier: r.tier,
          ratio: r.ratio,
          limit: route && r.status === 'ok' ? limitTerms(index, route, card, when) : null,
          miles: n > 0 && r.status === 'ok' ? transfer(index, card, p.slug, n, when).miles : null,
        }
      })
      return { programme: p, group: groupOf(p), cells, ...decide(cells, byMiles) }
    })
    .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || a.programme.name.replace(/^the\s+/i, '').localeCompare(b.programme.name.replace(/^the\s+/i, '')))

  const shared = rows.filter((r) => r.cells.every(reaches)).map((r) => r.programme.slug)
  const union = rows.filter((r) => r.cells.some(reaches)).map((r) => r.programme.slug)
  const sides: CardSide[] = list.map((card, i) => {
    const mine = rows.filter((r) => reaches(r.cells[i]))
    return {
      card,
      reached: mine.map((r) => r.programme.slug),
      groups: GROUP_ORDER.map((group) => ({ group, count: mine.filter((r) => r.group === group).length })).filter((g) => g.count > 0),
      better: rows.filter((r) => r.better === card).length,
      only: rows.filter((r) => r.only === card).map((r) => r.programme.slug),
      usualLimit: usual(rows.map((r) => r.cells[i].limit)),
    }
  })
  const c: Comparison = { cards: list, byMiles, rows, sides, shared, union, summary: [] }
  c.summary = compareSummary(index, c)
  return c
}

/** "A", "A and B", "A, B and C". */
export function listNames(names: string[], max = names.length): string {
  const shown = names.length > max ? [...names.slice(0, max), `${formatNumber(names.length - max)} more`] : names
  return shown.length <= 1 ? shown.join('') : `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`
}

/** The summary: every count comes from the comparison's rows. */
export function compareSummary(index: DataIndex, c: Comparison): string[] {
  if (c.sides.length < 2) return []
  const name = (card: string) => index.card(card)?.shortName ?? card
  const prog = (slug: string) => index.programme(slug)?.shortName ?? slug
  const s = c.sides
  const out: string[] = []

  const all = s.length === 2 ? 'both' : `all ${numberWord(s.length)}`
  const reachBits = s.map((x, i) => `${name(x.card)}${i === 0 ? ' reaches' : ''} ${formatNumber(x.reached.length)}`)
  out.push(`${listNames(reachBits)} programmes; ${c.shared.length === 0 ? 'none is reached by ' + all : `${formatNumber(c.shared.length)} ${c.shared.length === 1 ? 'is' : 'are'} reached by ${all}`}.`)

  const contested = c.rows.filter((r) => r.cells.filter((x) => x.status === 'ok').length >= 2)
  if (contested.length) {
    const winners = s.filter((x) => x.better > 0).sort((a, b) => b.better - a.better)
    const held = contested.filter((r) => r.held).length
    const ties = contested.length - contested.filter((r) => r.better).length - held
    const what = c.byMiles ? 'gets more miles or points' : 'has the better rate'
    const scope = `of the ${formatNumber(contested.length)} ${contested.length === 1 ? 'programme' : 'programmes'} ${s.length === 2 ? 'both reach' : 'two or more reach'}`
    const tail = [ties ? `${formatNumber(ties)} ${ties === 1 ? 'is a tie' : 'are ties'}` : '', held ? `in ${formatNumber(held)} the higher figure rests on a reported rate, so we call neither better` : ''].filter(Boolean).join('; ')
    if (winners.length === 0) out.push(`No card ${what} in any ${scope}${tail ? `: ${tail}` : ''}.`)
    else if (winners.length === 1 && winners[0].better === contested.length) out.push(`${name(winners[0].card)} ${what} in every one ${scope}.`)
    else out.push(`${listNames(winners.map((x, i) => `${name(x.card)} ${i === 0 ? `${what} in ` : ''}${formatNumber(x.better)}`))} ${scope}${tail ? `; ${tail}` : ''}.`)
  }

  for (const x of s) if (x.only.length) out.push(`Only ${name(x.card)} reaches ${listNames(x.only.map(prog), 4)}.`)

  const widest = [...s].sort((a, b) => b.reached.length - a.reached.length)[0]
  const adds = c.union.length - widest.reached.length
  out.push(adds > 0
    ? `Together they reach ${formatNumber(c.union.length)} programmes, ${formatNumber(adds)} more than ${name(widest.card)} alone.`
    : `Together they reach no programme that ${name(widest.card)} does not reach alone.`)
  return out
}

// ---------------------------------------------------------------------------
// The per-card summary
// ---------------------------------------------------------------------------

export interface CardFact {
  term: string
  detail: string
}

/**
 * The facts in a card's column summary, as a definition list. Card reviews:
 * add the card's fees, earn rate and our rating here (or concatenate rows from
 * your own module); the compare page renders every row this returns, in order.
 */
export function cardFacts(index: DataIndex, card: string, side: CardSide | undefined, when: When = 'today'): CardFact[] {
  const c = index.card(card)
  if (!c) return []
  const reach = reachCount(index, card, when)
  const facts: CardFact[] = [
    { term: 'Bank', detail: index.bank(c.bank)?.name ?? c.bank },
    { term: 'Earns', detail: c.pointsName },
    { term: 'Reaches', detail: reach.programmes ? `${formatNumber(reach.programmes)} ${reach.programmes === 1 ? 'programme' : 'programmes'}` : 'No airline or hotel programme' },
  ]
  if (side?.groups.length) facts.push({ term: 'Of which', detail: side.groups.map((g) => `${g.group} ${formatNumber(g.count)}`).join(', ') })
  if (side?.usualLimit) facts.push({ term: 'Usual limit', detail: side.usualLimit })
  if (c.availability !== 'open') facts.push({ term: 'Status', detail: c.availability === 'closed' ? 'Closed to new applicants' : 'By invitation only' })
  return facts
}

// ---------------------------------------------------------------------------
// Starting pairs
// ---------------------------------------------------------------------------

export interface StartingPair {
  cards: [string, string]
  kind: 'similar' | 'complementary'
}

/**
 * Pairs to start from, among featured cards open to new applicants: the two
 * most similar (by the engine's route overlap, different banks) and the two
 * that fill each other's gaps most (widest reach together, least shared).
 */
export function startingPairs(index: DataIndex, when: When = 'today'): StartingPair[] {
  const pool = index.cards.filter((c) => c.featured && c.availability !== 'closed' && index.routesForCard(c.slug).some((r) => r.tier !== 'unconfirmed'))
  const pairs: { a: string; b: string; share: number; shared: number; union: number; sameBank: boolean }[] = []
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      const o = overlap(index, pool[i].slug, pool[j].slug, when)
      const back = overlap(index, pool[j].slug, pool[i].slug, when)
      const reachA = index.routesForCard(pool[i].slug).filter((r) => r.tier !== 'unconfirmed').length
      pairs.push({ a: pool[i].slug, b: pool[j].slug, share: Math.min(o.share, back.share), shared: o.shared.length, union: reachA + o.adds.length, sameBank: pool[i].bank === pool[j].bank })
    }
  }
  const used = new Set<string>()
  const out: StartingPair[] = []
  const take = (list: typeof pairs, kind: StartingPair['kind'], n: number) => {
    let k = 0
    for (const p of list) {
      if (k >= n) break
      if (used.has(p.a) || used.has(p.b)) continue
      used.add(p.a)
      used.add(p.b)
      out.push({ cards: [p.a, p.b], kind })
      k++
    }
  }
  take([...pairs].filter((p) => !p.sameBank && p.shared >= 5).sort((x, y) => y.share - x.share || y.shared - x.shared), 'similar', 2)
  take([...pairs].filter((p) => !p.sameBank).sort((x, y) => (y.union - y.shared) - (x.union - x.shared) || y.union - x.union), 'complementary', 2)
  return out
}
