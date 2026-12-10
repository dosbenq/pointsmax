// What a programme page (and the programmes index) says, computed once from
// the engine. The hero, the target block's default state, the route list and
// the FAQ all read these facts, so generated words cannot disagree with the
// figures beside them. Pure: the data index is passed in.

import {
  allowancesFor, bankShortName, changeDates, maxDays, formatNumber, numberWord, periodCount, periodWord, programmeStats, ratioText, reachTarget, termsAt, transfer, unitWord,
  type Allowance, type DataIndex, type Need, type ProgrammeStats, type Ratio, type Route, type Tier, type When,
} from '@/lib/guide/calc'
import { accentGroup, type AccentGroup } from '@/lib/guide/accents'
import { bestRate, compareRoutes } from '@/lib/guide/views'
import type { ClientProgramme } from '@/lib/guide/calc'

/** The target shown before the reader types one: a round figure, labelled as an example. Never a price. */
export const DEFAULT_TARGET = 50_000
/** Round figures to tap. Not award prices. */
export const TARGET_PRESETS = [10_000, 25_000, 50_000, 1_00_000, 2_00_000]
/** "Everything you have": large enough that only caps limit a transfer. */
const UNLIMITED = 1_00_00_00_000

/** The order programme groups appear in, everywhere. */
export const GROUP_ORDER: AccentGroup[] = ['Star Alliance', 'oneworld', 'SkyTeam', 'Unaligned', 'Hotels']

export function groupId(g: AccentGroup): string {
  return g.toLowerCase().replace(/\s+/g, '-')
}

/** "Star Alliance", "oneworld", "SkyTeam", "Unaligned airlines", "Hotels". */
export function groupTitle(g: AccentGroup): string {
  return g === 'Unaligned' ? 'Unaligned airlines' : g
}

// ---------------------------------------------------------------------------
// Allowance per card: what one period lets through
// ---------------------------------------------------------------------------

export interface Room {
  /** no-maximum: the bank says there is none; unstated: no cap published; capped: a yearly or monthly allowance. */
  kind: 'no-maximum' | 'unstated' | 'capped' | 'none'
  /** Programme units one period lets through (capped only). */
  miles: number | null
  period: 'year' | 'month' | null
  /** The allowance that limits it (capped only). */
  allowance: Allowance | null
}

/**
 * The most programme units one period lets through from this card, by
 * transferring "everything" through the engine (only allowances can stop it).
 * `none` when the route has no number on this date.
 */
export function roomFor(index: DataIndex, card: string, programme: string, when: When = 'today'): Room {
  const route = index.route(card, programme)
  if (!route) return { kind: 'none', miles: null, period: null, allowance: null }
  const t = termsAt(index, route, when)
  if (t.status !== 'ok' || !t.ratio) return { kind: 'none', miles: null, period: null, allowance: null }
  if (t.caps === null) return { kind: 'unstated', miles: null, period: null, allowance: null }
  const allowances = allowancesFor(route, card, t.caps)
  if (t.caps.length === 0) return { kind: 'no-maximum', miles: null, period: null, allowance: null }
  if (allowances.length === 0) return { kind: 'unstated', miles: null, period: null, allowance: null }
  const r = transfer(index, card, programme, UNLIMITED, when)
  const limit = r.limits.find((l) => l.kind === 'allowance')
  const binding = limit && limit.kind === 'allowance' ? allowances.find((a) => a.id === limit.allowanceId) ?? allowances[0] : allowances[0]
  return { kind: 'capped', miles: r.miles, period: binding.period, allowance: binding }
}

/** Units a year, for ranking allowances only (a monthly room counts twelve times). */
function yearly(room: Room): number {
  if (room.kind === 'no-maximum') return Number.POSITIVE_INFINITY
  if (room.kind !== 'capped' || room.miles === null) return -1
  return room.period === 'month' ? room.miles * 12 : room.miles
}

/** "1,20,000 miles a year", "No maximum", "No cap published". */
export function roomText(room: Room, kind: 'airline' | 'hotel'): string {
  if (room.kind === 'no-maximum') return 'No maximum'
  if (room.kind === 'unstated') return 'No cap published'
  if (room.kind === 'none' || room.miles === null || !room.period) return ''
  return `${formatNumber(room.miles)} ${unitWord(kind, room.miles)} ${periodWord(room.period)}`
}

// ---------------------------------------------------------------------------
// The programme's facts
// ---------------------------------------------------------------------------

export interface RouteLine {
  route: Route
  /** Same terms on every card listed. */
  cards: string[]
  tier: Tier
  ratio: Ratio | null
  room: Room
}

export interface BankBlock {
  bank: string
  name: string
  lines: RouteLine[]
}

export interface ProgrammeFacts {
  programme: ClientProgramme
  group: AccentGroup
  stats: ProgrammeStats
  /** Cards with a route we can put a number on, and those we could not confirm. */
  numberedCards: string[]
  unconfirmedCards: string[]
  bankCount: number
  /** The best rate a bank confirms, and every card with it. Null when no route is confirmed. */
  bestConfirmed: { ratio: Ratio; cards: string[] } | null
  /** The best reported rate, only when it beats the best confirmed one (or none is confirmed). */
  bestReported: { ratio: Ratio; cards: string[] } | null
  /** The allowance that lets the most through, and every card with it. */
  widest: { room: Room; cards: string[] } | null
  /** Cards whose bank says there is no maximum. */
  noMaximum: string[]
  /** Cards with a published yearly or monthly cap. */
  capped: string[]
  /** reachTarget at the example target, today. */
  ranking: Need[]
  target: number
  /** Announced changes that touch a route here. */
  changes: string[]
  /** The ranking after the first announced change. */
  rankingAfter: Need[] | null
  /** Banks, most cards first, each with its route lines best first. */
  banks: BankBlock[]
}

function cardsAtRate(routes: Route[], ratio: Ratio, tier: Tier): string[] {
  return routes.filter((r) => r.tier === tier && r.ratio && r.ratio[0] === ratio[0] && r.ratio[1] === ratio[1]).flatMap((r) => r.cards)
}

export function programmeFacts(index: DataIndex, slug: string, target = DEFAULT_TARGET): ProgrammeFacts | null {
  const programme = index.programme(slug)
  if (!programme) return null
  const routes = index.routesForProgramme(slug)
  const numbered = routes.filter((r) => r.tier !== 'unconfirmed')
  const confirmed = routes.filter((r) => r.tier === 'confirmed')
  const reported = routes.filter((r) => r.tier === 'reported')

  const bc = bestRate(index, confirmed)
  const bestConfirmed = bc ? { ratio: bc.ratio, cards: cardsAtRate(confirmed, bc.ratio, 'confirmed') } : null
  const br = bestRate(index, reported)
  const bestReported = br && (!bc || br.ratio[1] / br.ratio[0] > bc.ratio[1] / bc.ratio[0]) ? { ratio: br.ratio, cards: cardsAtRate(reported, br.ratio, 'reported') } : null

  const rooms = numbered.flatMap((r) => r.cards.map((c) => ({ card: c, room: roomFor(index, c, slug) })))
  const noMaximum = rooms.filter((x) => x.room.kind === 'no-maximum').map((x) => x.card)
  const capped = rooms.filter((x) => x.room.kind === 'capped').map((x) => x.card)
  let widest: ProgrammeFacts['widest'] = null
  for (const x of rooms) {
    const y = yearly(x.room)
    if (y < 0) continue
    const w = widest ? yearly(widest.room) : -1
    if (y > w) widest = { room: x.room, cards: [x.card] }
    else if (y === w && widest) widest.cards.push(x.card)
  }

  const changes = changeDates(index, routes.flatMap((r) => r.cards)).filter((d) => routes.some((r) => r.change?.effective === d))
  const nameOf = (r: Route) => index.card(r.cards[0])?.name ?? r.cards[0]
  const banks: BankBlock[] = []
  for (const b of index.banks) {
    const rs = routes.filter((r) => r.bank === b.slug).sort(compareRoutes(index, 'today', nameOf))
    if (!rs.length) continue
    banks.push({
      bank: b.slug,
      name: b.name,
      lines: rs.map((r) => ({ route: r, cards: r.cards, tier: r.tier, ratio: r.ratio, room: roomFor(index, r.cards[0], slug) })),
    })
  }
  banks.sort((a, b) => b.lines.reduce((n, l) => n + l.cards.length, 0) - a.lines.reduce((n, l) => n + l.cards.length, 0))

  return {
    programme,
    group: accentGroup(programme),
    stats: programmeStats(index, slug, target),
    numberedCards: numbered.flatMap((r) => r.cards),
    unconfirmedCards: routes.filter((r) => r.tier === 'unconfirmed').flatMap((r) => r.cards),
    bankCount: new Set(routes.map((r) => r.bank)).size,
    bestConfirmed,
    bestReported,
    widest,
    noMaximum,
    capped,
    ranking: reachTarget(index, slug, target),
    target,
    changes,
    rankingAfter: changes[0] ? reachTarget(index, slug, target, changes[0]) : null,
    banks,
  }
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

/** "A, B and C"; past `max` names, "A, B and 4 more". */
export function listNames(names: string[], max = 4): string {
  if (names.length === 0) return ''
  if (names.length > max) return `${names.slice(0, max - 1).join(', ')} and ${formatNumber(names.length - (max - 1))} more`
  if (names.length === 1) return names[0]
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

function cardNames(index: DataIndex, slugs: string[], max = 4): string {
  return listNames(slugs.map((s) => index.card(s)?.name ?? s), max)
}

/** One line under the name: what the programme is, and who reaches it. Every count from the facts. */
export function programmeLine(index: DataIndex, f: ProgrammeFacts): string {
  const p = f.programme
  const owner = possessive(p.operator)
  const what = p.kind === 'hotel' ? `${owner} hotel programme` : p.alliance ? `${owner} programme, in ${p.alliance}` : `${owner} programme, outside the three alliances`
  const n = f.numberedCards.length
  const reach = n === 0
    ? 'We could not confirm a route from any Indian card.'
    : `${capital(numberWord(n))} Indian ${n === 1 ? 'card transfers' : 'cards transfer'} here${f.bankCount > 1 ? ` from ${numberWord(f.bankCount)} banks` : ''}`
  if (n === 0) return `${what}. ${reach}`
  const conf = f.stats.confirmedCards
  const tail = conf === 0 ? '; no bank publishes its rate, so every route is reported.' : conf === n ? ', all at rates the bank publishes.' : `; ${numberWord(conf)} at rates the bank publishes.`
  return `${what}. ${reach}${tail}`
}

/** "Emirates'", "Air India's". */
export function possessive(name: string): string {
  return name.endsWith('s') ? `${name}'` : `${name}'s`
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export interface Faq {
  question: string
  answer: string
}

/** What it takes from one card, in words: "12,500 EDGE Miles at 1 : 4, within one year's cap". */
export function needWords(index: DataIndex, n: Need): string {
  const c = index.card(n.card)
  if (n.status !== 'ok' || !n.ratio || !c) return ''
  const pts = `${formatNumber(n.pointsNeeded)} ${c.pointsName} at ${ratioText(n.ratio)}${n.tier === 'reported' ? ' (reported, not published by the bank)' : ''}`
  if (!n.reachable) return `${pts}, but its cap is below the minimum transfer, so it cannot get there`
  if (n.periods > 1 && n.period) return `${pts}, spread over ${periodCount(n.periods, n.period)} because of its cap`
  return pts
}

/**
 * The FAQ, answered from the same facts the page shows (the ranking is the
 * target block's default state). Tested against those figures.
 */
export function programmeFaq(index: DataIndex, f: ProgrammeFacts): Faq[] {
  const p = f.programme
  const unit = unitWord(p.kind, f.target)
  const out: Faq[] = []
  const banksOf = (cards: string[]) => new Set(cards.map((c) => index.card(c)?.bank)).size

  out.push({
    question: `Which Indian credit cards transfer points to ${p.name}?`,
    answer: f.numberedCards.length
      ? `${capital(numberWord(f.numberedCards.length))} ${f.numberedCards.length === 1 ? 'card' : 'cards'} from ${numberWord(banksOf(f.numberedCards))} ${banksOf(f.numberedCards) === 1 ? 'bank' : 'banks'}: ${cardNames(index, f.numberedCards, 8)}.${f.unconfirmedCards.length ? ` We could not confirm the route from ${cardNames(index, f.unconfirmedCards, 6)}, so we show no rate for ${f.unconfirmedCards.length === 1 ? 'it' : 'them'}.` : ''}`
      : `We could not confirm a route from any Indian card${f.unconfirmedCards.length ? ` (${cardNames(index, f.unconfirmedCards, 6)} may have one)` : ''}, so we show no rate.`,
  })

  const top = f.ranking.find((n) => n.status === 'ok' && n.reachable)
  if (top) {
    const tied = f.ranking.filter((n) => n.best).map((n) => n.card)
    out.push({
      question: `How many card points does ${formatNumber(f.target)} ${p.shortName} ${unit} take?`,
      answer: `Fewest from ${cardNames(index, tied, 3)}: ${needWords(index, top)}. ${formatNumber(f.target)} is an example target, not the price of an award.`,
    })
  }

  if (f.bestConfirmed || f.bestReported) {
    const parts: string[] = []
    if (f.bestConfirmed) parts.push(`${ratioText(f.bestConfirmed.ratio)} from ${cardNames(index, f.bestConfirmed.cards, 3)}, confirmed by the bank`)
    if (f.bestReported) parts.push(`${f.bestConfirmed ? 'a reported ' : ''}${ratioText(f.bestReported.ratio)} from ${cardNames(index, f.bestReported.cards, 3)}${f.bestConfirmed ? '' : ' (reported; no bank publishes a rate here)'}`)
    out.push({ question: `What is the best transfer rate to ${p.name}?`, answer: `${capital(parts.join('; '))}.` })
  }

  if (f.numberedCards.length) {
    const bits: string[] = []
    if (f.noMaximum.length) bits.push(`${cardNames(index, f.noMaximum, 3)} ${f.noMaximum.length === 1 ? 'has' : 'have'} no maximum`)
    if (f.widest && f.widest.room.kind === 'capped') bits.push(`the widest published cap lets ${roomText(f.widest.room, p.kind)} through, from ${cardNames(index, f.widest.cards, 3)}`)
    const unstated = f.numberedCards.length - f.noMaximum.length - f.capped.length
    out.push({
      question: `Is there a limit on transfers to ${p.shortName}?`,
      answer: `${capsLead(f.capped.length, f.numberedCards.length)} a yearly or monthly cap here${bits.length ? `; ${bits.join(', and ')}` : ''}.${unstated > 0 ? ` For ${numberWord(unstated)} the bank publishes no cap.` : ''}`,
    })
  }

  if (f.changes[0] && f.rankingAfter) {
    const date = f.changes[0]
    const after = f.rankingAfter.find((n) => n.status === 'ok' && n.reachable)
    const changed = f.rankingAfter.filter((n) => n.changed).map((n) => n.card)
    if (changed.length) {
      out.push({
        question: `What changes for ${p.shortName} transfers from ${formatDateWords(date)}?`,
        answer: `New rates apply on ${cardNames(index, changed, 4)}. ${after ? `For ${formatNumber(f.target)} ${unit} the fewest points then come from ${cardNames(index, f.rankingAfter.filter((n) => n.best).map((n) => n.card), 3)}: ${needWords(index, after)}.` : ''}`.trim(),
      })
    }
  }
  return out
}

function capsLead(capped: number, all: number): string {
  if (capped === 0) return `None of the ${numberWord(all)} ${all === 1 ? 'card has' : 'cards has'}`
  if (capped === all) return all === 1 ? 'The one card has' : `All ${numberWord(all)} cards have`
  return `${capital(numberWord(capped))} of the ${numberWord(all)} cards ${capped === 1 ? 'has' : 'have'}`
}

function formatDateWords(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  return `${d} ${months[m - 1]} ${y}`
}

// ---------------------------------------------------------------------------
// Index entries
// ---------------------------------------------------------------------------

export interface IndexEntry {
  slug: string
  name: string
  shortName: string
  operator: string
  kind: 'airline' | 'hotel'
  group: AccentGroup
  /** Cards with a number here; and those reaching it at a confirmed rate. */
  cards: string[]
  confirmedCards: string[]
  unconfirmed: number
  /** "1 : 4", the best confirmed rate; or the best reported one when nothing is confirmed. */
  best: { text: string; tier: Tier } | null
  /** Words for the tile: "Best confirmed 1 : 4". */
  bestLabel: string
}

export function indexEntry(index: DataIndex, p: ClientProgramme): IndexEntry {
  const f = programmeFacts(index, p.slug)
  if (!f) throw new Error(p.slug)
  const best = f.bestConfirmed ? { text: ratioText(f.bestConfirmed.ratio), tier: 'confirmed' as Tier } : f.bestReported ? { text: ratioText(f.bestReported.ratio), tier: 'reported' as Tier } : null
  const confirmedCards = index.routesForProgramme(p.slug).filter((r) => r.tier === 'confirmed').flatMap((r) => r.cards)
  return {
    slug: p.slug,
    name: p.name,
    shortName: p.shortName,
    operator: p.operator,
    kind: p.kind,
    group: f.group,
    cards: f.numberedCards,
    confirmedCards,
    unconfirmed: f.unconfirmedCards.length,
    best,
    bestLabel: best ? (best.tier === 'confirmed' ? 'Best confirmed' : 'Best reported') : 'No confirmed rate',
  }
}

// ---------------------------------------------------------------------------
// A result in words (the boarding pass)
// ---------------------------------------------------------------------------

export interface CapWords {
  /** Two or three words for the stub: "Within a year", "Over 3 years", "No cap published". */
  short: string
  /** The exact terms: "Cap: 30,000 EDGE Miles a year, shared by Group A partners". */
  detail: string
  tone: 'good' | 'neutral' | 'caution'
}

/** The cap that limits a route, in the reader's units: "30,000 EDGE Miles a year". */
export function capAmountText(index: DataIndex, card: string, a: Allowance): string {
  const pointsName = index.card(card)?.pointsName ?? 'points'
  const unit = a.counts === 'programme_units' ? a.unit : a.unit === 'points' ? pointsName : a.unit
  return `${formatNumber(a.amount)} ${unit} ${periodWord(a.period)}`
}

/** Who else draws on the allowance. */
export function capScope(index: DataIndex, card: string, a: Allowance): string {
  if (a.counts === 'programme_units') return `the programme's own ${a.period === 'month' ? 'monthly' : 'yearly'} limit, shared by every ${index.bank(index.card(card)?.bank ?? '')?.name ?? 'bank'} card`
  if (a.shared && a.sharedWith) return `shared by ${a.sharedWith}`
  return 'for this partner only'
}

/** What binds a result, in human units with the exact figures beside them. */
export function capWords(index: DataIndex, n: Need, when: When = 'today'): CapWords {
  const pointsName = index.card(n.card)?.pointsName ?? 'points'
  const room = roomFor(index, n.card, n.programme, when)
  const a = room.allowance
  const capText = a ? capAmountText(index, n.card, a) : ''
  const scope = a ? capScope(index, n.card, a) : ''
  if (!n.reachable) return { short: 'Out of reach', detail: `The cap (${capText}) is below the minimum transfer.`, tone: 'caution' }
  if (room.kind === 'no-maximum') return { short: 'No maximum', detail: 'The bank sets no yearly or monthly limit.', tone: 'good' }
  if (room.kind === 'unstated') return { short: 'No cap published', detail: 'The bank publishes no yearly or monthly limit for this route.', tone: 'neutral' }
  if (n.periods > 1 && n.period) return { short: `Over ${periodCount(n.periods, n.period)}`, detail: `Cap: ${capText}, ${scope}. One ${n.period} lets ${formatNumber(n.roomPerPeriod)} ${pointsName} through.`, tone: 'caution' }
  return { short: n.period === 'month' ? 'Within a month' : 'Within a year', detail: `Fits the cap: ${capText}, ${scope}.`, tone: 'good' }
}

/** The minimum in exact figures. */
export function minimumWords(index: DataIndex, card: string, route: Route | null): string {
  const min = route?.min
  if (!route || !min) return 'No minimum published'
  const pointsName = index.card(card)?.pointsName ?? 'points'
  const kind = index.programme(route.programme)?.kind ?? 'airline'
  const bits: string[] = []
  if (min.points !== null) bits.push(`${formatNumber(min.points)} ${pointsName}`)
  if (min.multipleOf && min.multipleOf > 1) bits.push(`in steps of ${formatNumber(min.multipleOf)}`)
  if (min.programmeUnits !== null) bits.push(`at least ${formatNumber(min.programmeUnits)} ${unitWord(kind, min.programmeUnits)} a transfer`)
  if (bits.length === 0) return 'No minimum published'
  return `${bits.join(', ')}${min.uncertain ? ' (reports differ; we use the higher figure)' : ''}`
}

/**
 * The job label over each boarding pass, computed from the ranking and never
 * asserted. Each label names something true of that card and of no card
 * ranked above it: the fewest points; the fewest at a confirmed rate (when a
 * reported rate leads); the fewest in one go (when the cards above need more
 * than one period); no stated maximum; the quickest to arrive; the best from a
 * bank not yet shown. Anything else is its place: "Second fewest points".
 */
const ORDINAL: Record<number, string> = { 2: 'Second', 3: 'Third', 4: 'Fourth', 5: 'Fifth' }

export function passJobs(index: DataIndex, ranked: Need[], count: number, when: When = 'today'): string[] {
  const used = new Set<string>()
  const banks = new Set<string>()
  const list = ranked.filter((n) => n.status === 'ok')
  const days = (n: Need) => maxDays(n.route?.time ?? null) ?? Infinity
  const noMax = (n: Need) => roomFor(index, n.card, n.programme, when).kind === 'no-maximum'
  return list.slice(0, count).map((n, i) => {
    const above = list.slice(0, i)
    const bank = index.card(n.card)?.bank ?? ''
    const fresh = bank !== '' && !banks.has(bank)
    banks.add(bank)
    const pick = (id: string, label: string) => { used.add(id); return label }
    if (n.best && !used.has('best')) return pick('best', 'Fewest points')
    if (!above.length) return 'Fewest points'
    if (!used.has('confirmed') && n.tier === 'confirmed' && above.every((x) => x.tier !== 'confirmed')) return pick('confirmed', 'Fewest points at a confirmed rate')
    if (!used.has('one-go') && n.reachable && n.fitsInOnePeriod && above.every((x) => !x.fitsInOnePeriod)) return pick('one-go', 'Fewest points in one go')
    if (!used.has('no-max') && n.reachable && noMax(n) && !above.some(noMax)) return pick('no-max', 'No stated maximum')
    if (!used.has('fast') && days(n) < Infinity && above.every((x) => days(x) > days(n))) return pick('fast', 'Quickest to arrive')
    if (fresh) return `Best from ${bankShortName(index.bank(bank)?.name ?? bank)}`
    if (n.pointsNeeded === list[0].pointsNeeded) return 'Also the fewest points'
    const place = new Set(above.map((x) => x.pointsNeeded).filter((v) => v < n.pointsNeeded)).size + 1
    return `${ORDINAL[place] ?? 'Next'} fewest points`
  })
}
