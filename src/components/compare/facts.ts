// Two or three cards side by side: every fact the compare page shows, from
// the engine. The summary sentences are built from the same rows as the
// table (wins, only-routes, allowances), so the words cannot disagree with
// the figures. Pure: the data index is passed in.

import { formatNumber, numberWord, overlap, ratioText, transfer, type ClientProgramme, type DataIndex, type Ratio, type Tier, type When } from '@/lib/guide/calc'
import { accentGroup, type AccentGroup } from '@/lib/guide/accents'
import { GROUP_ORDER, listNames, roomFor, type Room } from '../programs/facts'

export type Side = 'a' | 'b' | 'c'
export const SIDES: Side[] = ['a', 'b', 'c']
export const MAX_SIDES = 3

export interface Cell {
  side: Side
  card: string
  status: 'ok' | 'unconfirmed' | 'unclear' | 'no-route'
  tier: Tier | null
  ratio: Ratio | null
  /** What the balance becomes here, within caps (0 when nothing moves). */
  miles: number
  pointsUsed: number
  /** True when an allowance cut the balance down. */
  capped: boolean
  room: Room
}

export interface Row {
  programme: ClientProgramme
  group: AccentGroup
  cells: Cell[]
  /** The side that lands more here, only where the sides differ (see decide()). */
  winner: Side | null
  /** Set when exactly one side reaches the programme with a number. */
  only: Side | null
  /** True when the larger figure rests on a reported rate against a confirmed one at the same rate: no win shown. */
  held: boolean
}

/**
 * Who wins a row. Only sides with a number take part. The most miles wins;
 * at equal miles a confirmed rate beats a reported one; a tie is no win; a
 * reported route never wins over a confirmed one at the same rate (even when
 * its cap lets more through). A single numbered side is an "only" route, not
 * a win.
 */
export function decide(cells: Cell[]): { winner: Side | null; only: Side | null; held: boolean } {
  const live = cells.filter((c) => c.status === 'ok' && c.ratio)
  // "Only" means no other side reaches it at all; a side left without a stated rate by a change still reaches it.
  const reaching = cells.filter((c) => c.status === 'ok' || c.status === 'unclear')
  if (live.length === 1 && reaching.length === 1 && cells.length > 1) return { winner: null, only: live[0].side, held: false }
  if (live.length < 2) return { winner: null, only: null, held: false }
  const max = Math.max(...live.map((c) => c.miles))
  if (max <= 0) return { winner: null, only: null, held: false }
  const top = live.filter((c) => c.miles === max)
  let pick: Cell | null = null
  if (top.length === 1) pick = top[0]
  else {
    const confirmed = top.filter((c) => c.tier === 'confirmed')
    pick = confirmed.length === 1 ? confirmed[0] : null
  }
  if (!pick) return { winner: null, only: null, held: false }
  if (pick.tier === 'reported' && live.some((c) => c !== pick && c.tier === 'confirmed' && c.ratio && pick?.ratio && c.ratio[0] * pick.ratio[1] === c.ratio[1] * pick.ratio[0])) {
    return { winner: null, only: null, held: true }
  }
  return { winner: pick.side, only: null, held: false }
}

export interface SideFacts {
  side: Side
  card: string
  /** Programmes reached (with a number, or left without a stated rate by an announced change), and of those at a confirmed rate. */
  reached: string[]
  /** Of `reached`, programmes an announced change leaves without a stated rate on this date. */
  unstated: string[]
  confirmed: number
  wins: number
  /** Programmes only this side reaches (with a number). */
  only: string[]
  /** Shared programmes where this side's yearly allowance lets more through. */
  wider: number
}

export interface Comparison {
  cards: string[]
  balance: number
  when: When
  rows: Row[]
  groups: { group: AccentGroup; rows: Row[] }[]
  sides: SideFacts[]
  /** Programmes every side reaches with a number. */
  shared: string[]
  /** Programmes at least one side reaches. */
  union: string[]
  /** Venn regions: key is the sides that reach it ("a", "ab", "abc"), value the programmes. */
  regions: Record<string, string[]>
  /** The cards together, as a wallet with the balance on each: programmes reached and miles within caps. */
  together: { reached: number; airlines: number; hotels: number; unstated: number; byGroup: { group: AccentGroup; reached: number; total: number }[] }
  summary: string[]
}

function yearly(room: Room): number {
  if (room.kind === 'no-maximum') return Number.POSITIVE_INFINITY
  if (room.kind !== 'capped' || room.miles === null) return -1
  return room.period === 'month' ? room.miles * 12 : room.miles
}

function cellFor(index: DataIndex, side: Side, card: string, programme: string, balance: number, when: When): Cell {
  const r = transfer(index, card, programme, balance, when)
  return {
    side,
    card,
    status: r.status,
    tier: r.tier,
    ratio: r.ratio,
    miles: r.miles,
    pointsUsed: r.pointsUsed,
    capped: r.limits.some((l) => l.kind === 'allowance'),
    room: r.status === 'ok' ? roomFor(index, card, programme, when) : { kind: 'none', miles: null, period: null, allowance: null },
  }
}

export function compareCards(index: DataIndex, cards: string[], balance: number, when: When = 'today'): Comparison {
  const list = cards.filter((c, i) => index.card(c) && cards.indexOf(c) === i).slice(0, MAX_SIDES)
  const sides = list.map((card, i) => ({ side: SIDES[i], card }))
  const progs = index.programmes.filter((p) => list.some((c) => index.route(c, p.slug)))
  const rows: Row[] = progs.map((p) => {
    const cells = sides.map((s) => cellFor(index, s.side, s.card, p.slug, balance, when))
    return { programme: p, group: accentGroup(p), cells, ...decide(cells) }
  })
  const order = (r: Row) => {
    const live = r.cells.filter((c) => c.status === 'ok').length
    return -live * 1e9 - Math.max(0, ...r.cells.map((c) => c.miles))
  }
  const groups = GROUP_ORDER.map((g) => ({ group: g, rows: rows.filter((r) => r.group === g).sort((a, b) => order(a) - order(b) || a.programme.name.localeCompare(b.programme.name)) })).filter((g) => g.rows.length)

  // A route an announced change leaves without a stated rate is still reach: it only has no number on this date.
  const reaches = (c: Cell) => c.status === 'ok' || c.status === 'unclear'
  const numbered = (side: Side) => rows.filter((r) => { const c = r.cells.find((x) => x.side === side); return c ? reaches(c) : false }).map((r) => r.programme.slug)
  const shared = rows.filter((r) => r.cells.every(reaches)).map((r) => r.programme.slug)
  const union = rows.filter((r) => r.cells.some(reaches)).map((r) => r.programme.slug)
  const regions: Record<string, string[]> = {}
  for (const r of rows) {
    const key = r.cells.filter(reaches).map((c) => c.side).join('')
    if (!key) continue
    ;(regions[key] ??= []).push(r.programme.slug)
  }

  const sideFacts: SideFacts[] = sides.map(({ side, card }) => {
    const reached = numbered(side)
    let wider = 0
    for (const slug of shared) {
      const row = rows.find((r) => r.programme.slug === slug)!
      const mine = yearly(row.cells.find((c) => c.side === side)!.room)
      const others = row.cells.filter((c) => c.side !== side).map((c) => yearly(c.room))
      if (mine >= 0 && others.every((o) => mine > o)) wider++
    }
    return {
      side,
      card,
      reached,
      unstated: rows.filter((r) => r.cells.find((c) => c.side === side)?.status === 'unclear').map((r) => r.programme.slug),
      confirmed: rows.filter((r) => r.cells.find((c) => c.side === side)?.tier === 'confirmed' && r.cells.find((c) => c.side === side)?.status === 'ok').length,
      wins: rows.filter((r) => r.winner === side).length,
      only: rows.filter((r) => r.only === side).map((r) => r.programme.slug),
      wider,
    }
  })

  const reach = rows.filter((r) => union.includes(r.programme.slug)).map((r) => r.programme)
  const together = {
    reached: reach.length,
    airlines: reach.filter((p) => p.kind === 'airline').length,
    hotels: reach.filter((p) => p.kind === 'hotel').length,
    unstated: rows.filter((r) => union.includes(r.programme.slug) && !r.cells.some((c) => c.status === 'ok')).length,
    byGroup: GROUP_ORDER.map((g) => ({ group: g, reached: reach.filter((p) => accentGroup(p) === g).length, total: index.programmes.filter((p) => accentGroup(p) === g).length })),
  }

  const c: Comparison = { cards: list, balance, when, rows, groups, sides: sideFacts, shared, union, regions, together, summary: [] }
  c.summary = compareSummary(index, c)
  return c
}

/** The generated summary: every count comes from the comparison's rows. */
export function compareSummary(index: DataIndex, c: Comparison): string[] {
  if (c.sides.length < 2) return []
  const name = (card: string) => index.card(card)?.shortName ?? card
  const prog = (slug: string) => index.programme(slug)?.shortName ?? slug
  const out: string[] = []
  const s = c.sides

  const reachBits = s.map((x) => `${name(x.card)} reaches ${formatNumber(x.reached.length)}${x.unstated.length ? ` (${formatNumber(x.unstated.length)} with rates not yet stated)` : ''}`)
  const all = s.length === 2 ? 'both' : `all ${numberWord(s.length)}`
  const sharedText = c.shared.length === 0 ? 'none in common' : `${formatNumber(c.shared.length)} ${c.shared.length === 1 ? 'is' : 'are'} reached by ${all}`
  out.push(`${listNames(reachBits, 3)} programmes; ${sharedText}.`)

  const contested = c.rows.filter((r) => r.cells.filter((x) => x.status === 'ok').length >= 2)
  const winners = s.filter((x) => x.wins > 0).sort((a, b) => b.wins - a.wins)
  const held = contested.filter((r) => r.held).length
  const ties = contested.length - contested.filter((r) => r.winner).length - held
  const scope = s.length === 2 ? 'they share' : 'two or more of them reach'
  const after = [ties ? `${formatNumber(ties)} ${ties === 1 ? 'is a tie' : 'are ties'}` : '', held ? `in ${formatNumber(held)} the larger figure rests on a reported rate, so we call no winner` : ''].filter(Boolean).join('; ')
  if (contested.length) {
    if (winners.length === 0) {
      out.push(`With ${formatNumber(c.balance)} points on each card, no card lands more anywhere they overlap${held ? ` that we can call: in ${formatNumber(held)} the larger figure rests on a reported rate` : ''}.`)
    } else {
      if (winners.length === 1 && winners[0].wins === contested.length) {
        out.push(`With ${formatNumber(c.balance)} points on each card, ${name(winners[0].card)} lands more in every one of the ${formatNumber(contested.length)} programmes ${scope}.`)
      } else {
        const parts = winners.map((x) => `${name(x.card)} lands more in ${formatNumber(x.wins)}`)
        out.push(`With ${formatNumber(c.balance)} points on each card, ${listNames(parts, 3)} of the ${formatNumber(contested.length)} programmes ${scope}${after ? `; ${after}` : ''}.`)
      }
    }
  }

  const wide = [...s].sort((a, b) => b.wider - a.wider)
  if (c.shared.length && wide[0].wider > 0) {
    const second = wide[1]
    out.push(`${name(wide[0].card)} has the wider allowances: more fits in a year in ${wide[0].wider === c.shared.length ? `every one of the ${formatNumber(c.shared.length)}` : `${formatNumber(wide[0].wider)} of the ${formatNumber(c.shared.length)}`} shared programmes${second && second.wider > 0 ? `, against ${formatNumber(second.wider)} for ${name(second.card)}` : ''}.`)
  }

  const onlyParts = s.filter((x) => x.only.length).map((x) => `only ${name(x.card)} reaches ${listNames(x.only.map(prog), 4)}`)
  if (onlyParts.length) {
    const text = onlyParts.join('; ')
    out.push(`${text.charAt(0).toUpperCase()}${text.slice(1)}.`)
  }
  return out
}

/** The ratio in words for a cell: "1 : 2", or nothing. */
export function cellRate(cell: Cell): string {
  return cell.ratio ? ratioText(cell.ratio) : ''
}

// ---------------------------------------------------------------------------
// Starting pairs
// ---------------------------------------------------------------------------

export interface StartingPair {
  cards: [string, string]
  kind: 'similar' | 'complementary'
  reason: string
}

/**
 * Good pairs to start from, among featured cards open to new applicants:
 * the two most similar (by the engine's route overlap, different banks
 * first) and the two most complementary (widest reach together, least shared).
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
  const take = (list: typeof pairs, kind: StartingPair['kind'], n: number, reason: (p: (typeof pairs)[number]) => string) => {
    let k = 0
    for (const p of list) {
      if (k >= n) break
      if (used.has(p.a) || used.has(p.b)) continue
      used.add(p.a)
      used.add(p.b)
      out.push({ cards: [p.a, p.b], kind, reason: reason(p) })
      k++
    }
  }
  take([...pairs].filter((p) => !p.sameBank && p.shared >= 5).sort((x, y) => y.share - x.share || y.shared - x.shared), 'similar', 2, (p) => `Close rivals: ${formatNumber(p.shared)} programmes in common`)
  take([...pairs].filter((p) => !p.sameBank).sort((x, y) => (y.union - y.shared) - (x.union - x.shared) || y.union - x.union), 'complementary', 2, (p) => `Fill each other's gaps: ${formatNumber(p.union)} programmes together, ${formatNumber(p.shared)} shared`)
  return out
}
