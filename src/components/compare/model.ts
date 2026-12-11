// Two or three cards side by side: every fact the compare page shows, from
// the engine. The summary sentences are built from the same rows as the
// table (better, only, together), so the words cannot disagree with the
// figures. Pure: the data index is passed in. Tested in compare.test.ts.

import {
  formatNumber, numberWord, perPoint, transfer,
  type ClientProgramme, type DataIndex, type Ratio, type Tier, type TransferStatus, type When,
} from '@/lib/guide/calc'
import { limitTerms } from '@/lib/guide/words'
import type { CompareEntry } from './entry'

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

/** "?cards=a,b" for a list of cards ('' for none), with "&spend=" when a monthly spend other than the example is set. */
export function searchFor(cards: string[], spend: number | null = null): string {
  if (!cards.length) return ''
  return `?cards=${cards.join(',')}${spend !== null && spend > 0 ? `&spend=${spend}` : ''}`
}

/** The monthly spend in `?spend=` (whole rupees, above zero), or null. */
export function spendFromSearch(search: string): number | null {
  const raw = new URLSearchParams(search).get('spend')
  const n = raw && /^\d{1,10}$/.test(raw) ? Number(raw) : 0
  return n > 0 ? n : null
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
// Match-ups: the pairs people weigh
// ---------------------------------------------------------------------------

/** What the match-up rule reads about a card. */
export interface Contender {
  slug: string
  bank: string
  featured: boolean
  open: boolean
  /** Annual fee in rupees, null when not known. */
  fee: number | null
  /** Our rating, null when not rated. */
  score: number | null
}

/** Fees within this factor of each other are one tier (Rs 500 is added to both, so a free card sits near a cheap one). */
export const SAME_TIER = 1.5
export const MATCH_UPS = 6

const tierGap = (a: Contender, b: Contender) => (Math.max(a.fee!, b.fee!) + 500) / (Math.min(a.fee!, b.fee!) + 500)
const rated = (c: Contender) => c.score !== null && c.fee !== null

/**
 * The match-ups on the empty page, chosen by rule: common cards (featured)
 * that are open to new applicants and rated, two banks, annual fees in the same
 * tier (within SAME_TIER of each other); the strongest pairs first (the sum of
 * the two ratings), each card in one pair only. When that makes fewer than
 * `n`, the cards left are paired within the next tier (SAME_TIER squared).
 */
export function matchUps(list: Contender[], n = MATCH_UPS): [string, string][] {
  const pool = list.filter((c) => c.featured && c.open && rated(c))
  const used = new Set<string>()
  const out: [string, string][] = []
  // Same tier first; if that leaves the row short, one tier wider (twice the factor) for the cards still unpaired.
  for (const limit of [SAME_TIER, SAME_TIER * SAME_TIER]) {
    const pairs: { a: Contender; b: Contender; sum: number; gap: number }[] = []
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const [a, b] = [pool[i], pool[j]]
        if (a.bank === b.bank || tierGap(a, b) > limit) continue
        pairs.push({ a, b, sum: a.score! + b.score!, gap: tierGap(a, b) })
      }
    }
    pairs.sort((x, y) => y.sum - x.sum || x.gap - y.gap || x.a.slug.localeCompare(y.a.slug))
    for (const p of pairs) {
      if (out.length >= n) break
      if (used.has(p.a.slug) || used.has(p.b.slug)) continue
      used.add(p.a.slug)
      used.add(p.b.slug)
      out.push([p.a.slug, p.b.slug])
    }
  }
  return out
}

/**
 * The cards most often weighed against one card: rated cards of other banks,
 * open to new applicants, in the same fee tier first, common cards first, then
 * the closest fee and the higher rating.
 */
export function rivals(list: Contender[], slug: string, n = 3, skip: string[] = []): string[] {
  const me = list.find((c) => c.slug === slug)
  if (!me || me.fee === null) return []
  return list
    .filter((c) => c.slug !== slug && !skip.includes(c.slug) && c.bank !== me.bank && c.open && rated(c))
    .map((c) => ({ c, same: tierGap(me, c) <= SAME_TIER, gap: tierGap(me, c) }))
    .sort((x, y) => Number(y.same) - Number(x.same) || Number(y.c.featured) - Number(x.c.featured) || (x.same ? y.c.score! - x.c.score! : x.gap - y.gap) || x.c.slug.localeCompare(y.c.slug))
    .slice(0, n)
    .map((x) => x.c.slug)
}

/** Every card as the match-up rule reads it, from the bundle and the compare entries. */
export function contenders(index: DataIndex, entries: Record<string, CompareEntry>): Contender[] {
  return index.cards.map((c) => {
    const e = entries[c.slug]
    return { slug: c.slug, bank: c.bank, featured: c.featured, open: c.availability !== 'closed', fee: e?.fee ? e.fee.a : null, score: e && typeof e.rt !== 'string' ? e.rt[0] : null }
  })
}
