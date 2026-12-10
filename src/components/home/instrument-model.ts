// The home instrument's view over the engine: what one card's points become
// in every programme it reaches, grouped the way a reader scans a departures
// board (airlines by alliance, then hotels), with the shared allowances that
// limit them. Pure: every number comes from calc/transfer.

import {
  allowancesForCard, changeDates, headlineRank, transfer, type Allowance, type HeadlineRole, type ClientProgramme, type DataIndex, type TransferResult, type When,
} from '@/lib/guide/calc'
import { allowanceScope, allowanceText, capUnit, formatNumber } from '@/lib/guide/calc/format'
import { bankShortName } from '@/lib/guide/calc/read'
import { accentGroup, type AccentGroup } from '@/lib/guide/accents'

/** The cards fanned in the hero deck: the ones most people hold. The picker has the rest. */
export const DECK = ['hdfc-infinia', 'axis-atlas', 'amex-india-platinum-charge', 'sbi-card-miles-elite', 'kotak-air-plus', 'axis-magnus', 'hdfc-regalia-gold'] as const

/** The example the page prerenders: a real card with a neutral example balance. */
export const EXAMPLE_CARD = 'axis-atlas'

/** Quick amounts under the sentence. */
export const QUICK_AMOUNTS = [50_000, 1_00_000, 2_00_000, 5_00_000] as const

/** Rows shown per group before "Show all". */
export const GROUP_PREVIEW = 4

export const GROUP_ORDER: AccentGroup[] = ['Star Alliance', 'oneworld', 'SkyTeam', 'Unaligned', 'Hotels']
export const GROUP_TITLE: Record<AccentGroup, string> = {
  'Star Alliance': 'Star Alliance',
  oneworld: 'oneworld',
  SkyTeam: 'SkyTeam',
  Unaligned: 'Other airlines',
  Hotels: 'Hotels',
}

export interface SharedAllowance {
  id: string
  allowance: Allowance
  /** "Group A", or "Shared allowance" when the bank names no group. */
  label: string
  /** Programmes that draw on it. */
  programmes: string[]
}

export interface BoardRow {
  programme: ClientProgramme
  result: TransferResult
  /** True when the row has a number (status ok). */
  numbered: boolean
  /** The shared allowance this route draws on (its label), if any. */
  shared: SharedAllowance | null
  /** True when an allowance cut the points that move. */
  capped: boolean
}

export interface BoardGroup {
  id: AccentGroup
  title: string
  rows: BoardRow[]
}

export interface Board {
  card: string
  points: number
  when: When
  groups: BoardGroup[]
  shared: SharedAllowance[]
  /** The row to open first and lead the hero with, by the engine's headline rule (an alliance airline first; see headlineRank). */
  best: BoardRow | null
  /** What the best row is the most of. */
  bestRole: HeadlineRole | null
  /** Destinations with a number, and all destinations. */
  numbered: number
  total: number
  /** Destinations an announced change leaves without a stated rate on this date (still reached; never shown as lost). */
  unstated: number
}

const TIER_RANK = { confirmed: 0, reported: 1, unconfirmed: 2 } as const

function name(p: ClientProgramme): string {
  return p.name.replace(/^the\s+/i, '')
}

/** Shared allowances (drawn on by more than one partner) of a card on a date, with a short label each. */
export function sharedAllowances(index: DataIndex, card: string, when: When = 'today'): SharedAllowance[] {
  const list = allowancesForCard(index, card, when).filter((a) => a.programmes.length > 1)
  return list.map((a) => ({
    id: a.allowance.id,
    allowance: a.allowance,
    label: a.allowance.group ? `Group ${a.allowance.group}` : a.allowance.period === 'month' ? 'Monthly allowance' : 'Shared allowance',
    programmes: a.programmes,
  }))
}

function rowOrder(a: BoardRow, b: BoardRow): number {
  return Number(b.numbered) - Number(a.numbered)
    || b.result.miles - a.result.miles
    || TIER_RANK[a.result.tier ?? 'unconfirmed'] - TIER_RANK[b.result.tier ?? 'unconfirmed']
    || name(a.programme).localeCompare(name(b.programme))
}

/**
 * Every destination of a card for `points` on `when`. Each row is the
 * transfer on its own (as if it were the only one this period), so a shared
 * allowance limits each row to the whole allowance; the meters say that the
 * partners share it.
 */
export function buildBoard(index: DataIndex, card: string, points: number, when: When = 'today'): Board {
  const shared = sharedAllowances(index, card, when)
  const rows: BoardRow[] = index.routesForCard(card).flatMap((route) => {
    const programme = index.programme(route.programme)
    if (!programme) return []
    const result = transfer(index, card, route.programme, points, when)
    const own = result.allowances.map((s) => s.allowance.id)
    return [{
      programme,
      result,
      numbered: result.status === 'ok',
      shared: shared.find((s) => own.includes(s.id) || (result.status !== 'ok' && s.programmes.includes(route.programme))) ?? null,
      capped: result.limits.some((l) => l.kind === 'allowance'),
    }]
  })
  const groups = GROUP_ORDER.map((id) => ({ id, title: GROUP_TITLE[id], rows: rows.filter((r) => accentGroup(r.programme) === id).sort(rowOrder) })).filter((g) => g.rows.length > 0)
  const head = headlineRank(index, rows.map((r) => r.result))
  const best = head ? rows.find((r) => r.result === head.result) ?? null : null
  return { card, points, when, groups, shared, best, bestRole: head?.role ?? null, numbered: rows.filter((r) => r.numbered).length, total: rows.length, unstated: rows.filter((r) => r.result.status === 'unclear').length }
}

/** What cut the transfer down, in plain words, with the exact terms. Null when every point moved. */
export function limitWords(index: DataIndex, result: TransferResult, pointsName: string): string | null {
  const parts: string[] = []
  for (const l of result.limits) {
    if (l.kind === 'allowance') {
      const a = result.allowances.find((s) => s.allowance.id === l.allowanceId)?.allowance
      if (!a) continue
      const unit = capUnit(a.unit, a.counts, pointsName)
      parts.push(a.counts === 'programme_units'
        ? `The programme takes at most ${formatNumber(a.amount)} ${unit} a year from this bank, so ${formatNumber(l.allowed)} ${pointsName} can move.`
        : `The allowance is ${allowanceText(a, pointsName)} (${allowanceScope(a).replace(/^\w/, (c) => c.toLowerCase())}), so ${formatNumber(l.allowed)} of ${formatNumber(result.asked)} move.`)
    } else if (l.kind === 'step') {
      parts.push(`Points move in steps of ${formatNumber(l.step)}, so ${formatNumber(l.dropped)} stay on the card.`)
    } else if (l.kind === 'minimum') {
      const pts = l.points !== null ? `${formatNumber(l.points)} ${pointsName}` : null
      const units = l.programmeUnits !== null ? `${formatNumber(l.programmeUnits)} ${index.programme(result.programme)?.kind === 'hotel' ? 'points' : 'miles'}` : null
      parts.push(`That is under the minimum transfer (${[pts, units].filter(Boolean).join(', or ')}), so nothing moves.`)
    }
  }
  return parts.length ? parts.join(' ') : null
}

/** A card's announced change dates: the options of the sentence's last word. */
export function whenOptions(index: DataIndex, card: string): When[] {
  return ['today', ...changeDates(index, [card])]
}

/** The fan for the deck: the usual cards, with the chosen one swapped in when it is not one of them. */
export function deckSlugs(selected: string): string[] {
  const list: string[] = [...DECK]
  if (!list.includes(selected)) list[list.length - 1] = selected
  return list
}

export interface InstrumentInput {
  card: string
  points: number
  when: When
}

/** Keeps a "when" only if the card has that change date. */
export function validWhen(index: DataIndex, card: string, when: When | null | undefined): When {
  return when && whenOptions(index, card).includes(when) ? when : 'today'
}

/**
 * The input a returning reader starts from: their wallet's first card and
 * its balance (the example balance when they entered none). Null without a wallet.
 */
export function seedFromWallet(index: DataIndex, wallet: { cards: { card: string; balance: number | null }[]; when: When }, fallbackPoints: number): (InstrumentInput & { ownBalance: boolean }) | null {
  const first = wallet.cards.find((c) => index.card(c.card))
  if (!first) return null
  const ownBalance = typeof first.balance === 'number' && first.balance > 0
  return { card: first.card, points: ownBalance ? (first.balance as number) : fallbackPoints, when: validWhen(index, first.card, wallet.when), ownBalance }
}

/** Reads ?card=&points=&when= (a shared instrument link). Unknown values are dropped. */
export function parseInstrumentQuery(index: DataIndex, search: string): Partial<InstrumentInput> {
  const q = new URLSearchParams(search)
  const out: Partial<InstrumentInput> = {}
  const card = q.get('card')
  if (card && index.card(card)) out.card = card
  const pts = Number(q.get('points'))
  if (q.get('points') && Number.isFinite(pts) && pts >= 0) out.points = Math.min(1_00_00_000, Math.floor(pts))
  const when = q.get('when')
  if (when && out.card) {
    const w = validWhen(index, out.card, when)
    if (w !== 'today') out.when = w
  }
  return out
}

/** The query string for an input, with only what differs from the example. */
export function instrumentQuery(input: InstrumentInput, example: InstrumentInput): string {
  const q = new URLSearchParams()
  if (input.card !== example.card) q.set('card', input.card)
  if (input.points !== example.points) q.set('points', String(input.points))
  if (input.when !== 'today') q.set('when', input.when)
  const s = q.toString()
  return s ? `?${s}` : ''
}

/** The card's name as people say it in a sentence: without the bank, a metal variant or "Credit Card" ("Atlas", "Infinia", "Platinum Charge"). */
export function shortCardName(name: string, bankName: string): string {
  const short = bankShortName(bankName)
  const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const banks = [bankName, short, short.split(' ')[0], 'American Express', 'Amex'].filter((b) => b && b.length >= 3).map(esc).join('|')
  const rest = name
    .split(' / ')[0]
    .replace(new RegExp(`^(${banks})\\s+`, 'i'), '')
    .replace(new RegExp(`\\s+(${banks})(\\s+Bank)?$`, 'i'), '')
    .replace(/\s+Credit Card$/i, '')
    .replace(/\s+Edition$/i, '')
    .trim()
  // Too short or a bare capitalised word ("Gold", "Air+", "MILES") reads better with the bank.
  return rest.length >= 5 && !/^[A-Z+]+$/.test(rest) ? rest : name
}


/** The length of sentence that fills the reserved four lines at full size (the example is 72 characters). */
export const SENTENCE_FIT_CHARS = 76

/**
 * A type scale for the sentence so that it always fits the same reserved
 * height: the height a sentence needs grows with its length times the square
 * of the type size, so a longer sentence is set smaller by the square root.
 */
export function sentenceFit(text: string, fits: number = SENTENCE_FIT_CHARS): number {
  const n = text.length
  return n <= fits ? 1 : Math.round(Math.sqrt(fits / n) * 1000) / 1000
}

/** On a phone the sentence reserves three lines: this length fills them (the example, 72 characters, takes three at 390px). */
export const SENTENCE_FIT_CHARS_PHONE = 74
