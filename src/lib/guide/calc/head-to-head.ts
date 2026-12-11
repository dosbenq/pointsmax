// Two or three cards against each other: which side is better on one measure,
// what a year at one monthly spend gives on each card, how far each card's
// points reach, and who wins on the three things the compare page's verdict
// weighs (miles a year, what the card costs at that spend, reach). Pure; every
// figure comes from yearPicture(), feeAt() and the routes, so the verdict can
// never disagree with the rows under it.

import type { DataIndex } from './data'
import type { CardFacts } from './facts'
import { yearPicture, type YearRow } from './review'
import { changeDates, termsAt } from './transfer'
import type { When } from './types'
import { allianceOf } from './wallet'

// ---------------------------------------------------------------------------
// Which side is better
// ---------------------------------------------------------------------------

/**
 * The outcome of one row: `best` holds the indexes of the cards with the best
 * value (more than one at a shared top), `same` is true when every card has
 * the same value, and `open` is true when fewer than two cards have a value
 * to compare (nothing is marked).
 */
export interface Mark {
  best: number[]
  same: boolean
  open: boolean
}

export const NO_MARK: Mark = { best: [], same: false, open: true }

/** Marks the best of `values` (null takes no part). A shared top marks every card on it unless all are equal. */
export function markBest(values: (number | null)[], better: 'higher' | 'lower'): Mark {
  const live = values.map((v, i) => ({ v, i })).filter((x): x is { v: number; i: number } => x.v !== null && !Number.isNaN(x.v))
  if (live.length < 2) return NO_MARK
  const top = better === 'higher' ? Math.max(...live.map((x) => x.v)) : Math.min(...live.map((x) => x.v))
  const best = live.filter((x) => x.v === top).map((x) => x.i)
  if (best.length === values.length) return { best: [], same: true, open: false }
  return { best, same: false, open: false }
}

/** The single winner of a mark, or null when the top is shared, all are equal or nothing compares. */
export function soleWinner(m: Mark): number | null {
  return m.best.length === 1 ? m.best[0] : null
}

// ---------------------------------------------------------------------------
// Lounges
// ---------------------------------------------------------------------------

export interface LoungeLevel {
  /** unlimited; a count a year; none free; or terms we cannot put on a scale. */
  kind: 'unlimited' | 'count' | 'none' | 'unclear'
  /** Free visits a year for a count (the lowest tier's when the bank gives tiers). */
  perYear: number | null
  /** True when the bank ties the access to a spend or a use of the card. */
  condition: boolean
  /** The terms' first clause, for an unclear level. */
  label: string | null
}

const CONDITION = /\b(needs?|only if|on rs|after|spend|spends|active)\b/i

/**
 * Lounge terms in the facts' own words read as a level we can compare:
 * "Unlimited, primary and add-on" -> unlimited; "3 visits per calendar quarter
 * (12 a year)" -> 12 a year; "none free: ... a usage fee" -> none. Anything we
 * cannot read with certainty is `unclear` and is never marked better or worse.
 */
export function loungeLevel(text: string | null | undefined): LoungeLevel {
  const none: LoungeLevel = { kind: 'none', perYear: 0, condition: false, label: null }
  if (!text || !text.trim()) return none
  const t = text.trim().toLowerCase()
  if (/^none\b/.test(t)) return none
  if (/^unlimited\b/.test(t)) return { kind: 'unlimited', perYear: null, condition: CONDITION.test(t), label: null }
  const first = text.trim().split(/[;,(]/)[0].trim()
  const unclear: LoungeLevel = { kind: 'unclear', perYear: null, condition: false, label: first.charAt(0).toUpperCase() + first.slice(1) }
  // "1 of the 3 vouchers": a share of another allowance, not a count of its own.
  if (/\d+\s+of\s+the\s+\d+/.test(t)) return unclear
  const year = t.match(/(?:^|[\s(])(\d+)\s+(?:[a-z]+\s+){0,4}(?:a|per)\s+(?:calendar\s+|membership\s+)?year\b/)
  if (year) return { kind: 'count', perYear: Number(year[1]), condition: CONDITION.test(t), label: null }
  const quarters = [...t.matchAll(/(?:^|[\s(])(\d+)\s+(?:[a-z]+\s+){0,3}(?:a|per)\s+(?:calendar\s+)?quarter\b/g)].map((m) => Number(m[1]))
  if (quarters.length) return { kind: 'count', perYear: Math.min(...quarters) * 4, condition: CONDITION.test(t), label: null }
  // A membership you pay to use is no free visit.
  if (/you pay|usage fee|charged/.test(t)) return none
  return unclear
}

/** A lounge level as a number to compare (more is better), or null when it cannot be compared. Conditions cost half a visit. */
export function loungeValue(l: LoungeLevel): number | null {
  if (l.kind === 'unclear') return null
  const base = l.kind === 'unlimited' ? 10_000 : l.kind === 'none' ? 0 : l.perYear ?? 0
  return base > 0 && l.condition ? base - 0.5 : base
}

// ---------------------------------------------------------------------------
// Reach
// ---------------------------------------------------------------------------

export type AllianceKey = 'Star Alliance' | 'oneworld' | 'SkyTeam'
export const ALLIANCE_KEYS: AllianceKey[] = ['Star Alliance', 'oneworld', 'SkyTeam']

export interface CardReach {
  /** Programmes reached with a rate on the date (confirmed or reported routes). */
  programmes: string[]
  /** Alliances with at least one such programme, in ALLIANCE_KEYS order. */
  alliances: AllianceKey[]
  /** Airline programmes among them. */
  airlines: number
  hotels: number
}

export function cardReach(index: DataIndex, card: string, when: When = 'today'): CardReach {
  const programmes: string[] = []
  const alliances = new Set<AllianceKey>()
  let airlines = 0
  let hotels = 0
  for (const r of index.routesForCard(card)) {
    if (r.tier === 'unconfirmed') continue
    const t = termsAt(index, r, when)
    if (t.status !== 'ok' || !t.ratio) continue
    const p = index.programme(r.programme)
    if (!p || programmes.includes(p.slug)) continue
    programmes.push(p.slug)
    if (p.kind === 'hotel') hotels++
    else airlines++
    const a = allianceOf(p)
    if (a && a !== 'Unaligned') alliances.add(a)
  }
  return { programmes, alliances: ALLIANCE_KEYS.filter((a) => alliances.has(a)), airlines, hotels }
}

// ---------------------------------------------------------------------------
// A year on each card
// ---------------------------------------------------------------------------

export interface CardYear {
  card: string
  /** Points in a year at the base rate plus counted milestones; null when the base rate is not known. */
  points: number | null
  basePoints: number | null
  bonusPoints: number | null
  /** The airline row that receives the most (an alliance airline first), or null. */
  best: YearRow | null
  /** What the card costs in the year at this spend: the annual fee, 0 when waived; null when the fee is not known. */
  feePaid: number | null
  annualFee: number | null
  waived: boolean
  waiverSpend: number | null
  /** The last announced change to the card's transfers, and the best row from then. */
  change: { date: string; best: YearRow | null } | null
}

const isAlliance = (r: YearRow) => r.rate.group === 'Star Alliance' || r.rate.group === 'oneworld' || r.rate.group === 'SkyTeam'

/** The row a card is compared on: the alliance airline that receives the most; else any airline. Hotels are not miles. */
export function bestAirline(rows: YearRow[]): YearRow | null {
  const pool = rows.filter(isAlliance).length ? rows.filter(isAlliance) : rows.filter((r) => r.rate.programme.kind === 'airline')
  return [...pool].sort((a, b) => b.miles - a.miles || (a.rate.tier === 'confirmed' ? 0 : 1) - (b.rate.tier === 'confirmed' ? 0 : 1))[0] ?? null
}

export function cardYear(index: DataIndex, facts: CardFacts | null, card: string, monthly: number, when: When = 'today'): CardYear {
  const y = yearPicture(index, facts, card, monthly, when)
  const fee = y?.fee ?? null
  // Without a base rate there is no year picture, but the fee is still known.
  const f = facts?.fees
  const annualFee = fee?.annual ?? (f && f.tier !== 'unconfirmed' && f.annual ? f.annual.amount : null)
  const waiverSpend = fee?.waiverSpend ?? (f && f.tier !== 'unconfirmed' ? f.waiver?.spend ?? null : null)
  const waived = fee?.waived ?? (annualFee !== null && (annualFee === 0 || (waiverSpend !== null && monthly * 12 >= waiverSpend)))
  const dates = changeDates(index, [card]).filter((d) => when === 'today' || d > when)
  const last = dates.at(-1) ?? null
  let change: CardYear['change'] = null
  if (last) {
    const later = yearPicture(index, facts, card, monthly, last)
    change = { date: last, best: later ? bestAirline(later.rows) : null }
  }
  return {
    card,
    points: y ? y.totalPoints : null,
    basePoints: y ? y.basePoints : null,
    bonusPoints: y ? y.bonusPoints : null,
    best: y ? bestAirline(y.rows) : null,
    feePaid: annualFee === null ? null : waived ? 0 : annualFee,
    annualFee,
    waived,
    waiverSpend,
    change,
  }
}

// ---------------------------------------------------------------------------
// The verdict's three questions
// ---------------------------------------------------------------------------

export interface Contest {
  /** Which card turns the spend into the most airline miles in its best programme. */
  miles: Mark
  /** Which card costs the least at this spend. */
  cost: Mark
  /** Which card reaches the most alliances, then the most programmes. */
  reach: Mark
  /** Miles from the last announced change on any of the cards (null when none is announced, or it changes nothing). */
  milesLater: { date: string; mark: Mark } | null
}

/** Reach as one comparable number: alliances first, programmes after (fewer than 1,000 programmes). */
export function reachValue(r: CardReach): number {
  return r.alliances.length * 1000 + r.programmes.length
}

export function contest(years: CardYear[], reach: CardReach[]): Contest {
  const miles = markBest(years.map((y) => y.best?.miles ?? null), 'higher')
  const cost = markBest(years.map((y) => y.feePaid), 'lower')
  const reachMark = markBest(reach.map(reachValue), 'higher')
  const changed = years.filter((y) => y.change).map((y) => y.change!.date).sort()
  let milesLater: Contest['milesLater'] = null
  if (changed.length) {
    const date = changed.at(-1)!
    const later = markBest(years.map((y) => (y.change ? y.change.best?.miles ?? null : y.best?.miles ?? null)), 'higher')
    const differs = later.same !== miles.same || later.best.join() !== miles.best.join()
    if (differs) milesLater = { date, mark: later }
  }
  return { miles, cost, reach: reachMark, milesLater }
}
