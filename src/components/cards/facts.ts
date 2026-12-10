// Pure helpers for the card and bank pages: how a card's routes group, the
// hero figure, the card's character in one sentence, alliance fit, what
// limited a transfer, the bank's "how transfers work" sentences, and the
// slim entries the card index filters. Every number comes from the engine
// (calc/); these only choose, group and word. Tested in facts.test.ts.

import {
  ALLIANCES, allianceOf, allowancesFor, allowancesForCard, allowanceScope, allowanceText, bankShortName, bankStats, capUnit, changeDates,
  describeRatio, formatDate, formatNumber, maxDays, numberWord, perPoint, ratioText, similarCards, termsAt, unitWord,
  type CardAllowance, type DataIndex, type Overlap, type Faq, type Ratio, type Route, type Tier, type TransferResult, type When,
} from '@/lib/guide/calc'
import { compareRoutes } from '@/lib/guide/views'

export type FitGroup = 'Star Alliance' | 'oneworld' | 'SkyTeam' | 'Unaligned' | 'Hotels'
export const FIT_GROUPS: FitGroup[] = [...ALLIANCES, 'Hotels']

/** The accent group of a programme (its alliance, unaligned airlines, or hotels). */
export function fitGroupOf(index: DataIndex, programme: string): FitGroup {
  const p = index.programme(programme)
  if (!p || p.kind === 'hotel') return 'Hotels'
  return allianceOf(p) ?? 'Unaligned'
}

export const FIT_TITLE: Record<FitGroup, string> = {
  'Star Alliance': 'Star Alliance',
  oneworld: 'oneworld',
  SkyTeam: 'SkyTeam',
  Unaligned: 'Airlines outside the alliances',
  Hotels: 'Hotels',
}

const nameOf = (index: DataIndex) => (r: Route) => index.programme(r.programme)?.name.replace(/^the\s+/i, '') ?? r.programme

/** Routes that give a number on this date (not unconfirmed, not unclear after a change). */
export function numberedRoutes(index: DataIndex, card: string, when: When = 'today'): Route[] {
  return index.routesForCard(card).filter((r) => termsAt(index, r, when).status === 'ok')
}

// ---------------------------------------------------------------------------
// Where the points go: sections
// ---------------------------------------------------------------------------

export interface RouteSection {
  id: string
  kind: 'allowance' | 'group'
  title: string
  /** For allowance sections: the allowance id (look it up for the chosen date with allowancesForCard). */
  allowanceId: string | null
  /** For group sections: the alliance or hotels. */
  group: FitGroup | null
  routes: Route[]
}

/**
 * A card's routes as the reader should see them: one section per shared
 * allowance that two or more partners draw on (Axis Group A and Group B,
 * HDFC's monthly SmartBuy allowance), then the rest by alliance and hotels.
 * Membership uses today's terms, so sections stay put when the reader
 * switches dates; rows inside are ordered for `when` (best rate first).
 * Unconfirmed routes are left out: list them with unconfirmedRoutes().
 */
export function routeSections(index: DataIndex, card: string, when: When = 'today'): RouteSection[] {
  const all = index.routesForCard(card).filter((r) => r.tier !== 'unconfirmed')
  const shared = allowancesForCard(index, card, 'today').filter((a) => a.allowance.shared && a.allowance.counts === 'card_points' && a.programmes.length >= 2)
  const placed = new Set<string>()
  const sections: RouteSection[] = []
  const order = compareRoutes(index, when, nameOf(index))
  for (const a of shared) {
    const routes = all.filter((r) => !placed.has(r.programme) && a.programmes.includes(r.programme))
    if (routes.length < 2) continue
    routes.forEach((r) => placed.add(r.programme))
    const g = a.allowance.group
    sections.push({
      id: g ? `group-${g.toLowerCase()}` : `shared-${sections.length + 1}`,
      kind: 'allowance',
      title: g ? `Group ${g}` : a.allowance.period === 'month' ? 'One monthly allowance' : 'One yearly allowance',
      allowanceId: a.allowance.id,
      group: null,
      routes: routes.sort(order),
    })
  }
  for (const g of FIT_GROUPS) {
    const routes = all.filter((r) => !placed.has(r.programme) && fitGroupOf(index, r.programme) === g)
    if (!routes.length) continue
    sections.push({ id: g.toLowerCase().replace(/\s+/g, '-'), kind: 'group', title: FIT_TITLE[g], allowanceId: null, group: g, routes: routes.sort(order) })
  }
  return sections
}

export function unconfirmedRoutes(index: DataIndex, card: string): Route[] {
  return index.routesForCard(card).filter((r) => r.tier === 'unconfirmed')
}

/** The allowance of a section on a date (amounts can change with an announced change; the id does not). */
export function sectionAllowance(index: DataIndex, card: string, section: RouteSection, when: When): CardAllowance | null {
  if (!section.allowanceId) return null
  return allowancesForCard(index, card, when).find((a) => a.allowance.id === section.allowanceId) ?? null
}

// ---------------------------------------------------------------------------
// Hero figure
// ---------------------------------------------------------------------------

export type HeroFigure =
  | { kind: 'programmes'; value: number; of: number; airlines: number; hotels: number }
  | { kind: 'rate'; ratio: Ratio; programme: string; programmes: number; unit: 'airline' | 'hotel' }
  | { kind: 'none' }

/** Cards reaching at least this many programmes lead with breadth; fewer lead with their best confirmed rate. */
export const HERO_BREADTH_MIN = 4

/** Best confirmed rate on a card (airlines before hotels), or null. */
export function bestConfirmed(index: DataIndex, card: string, when: When = 'today'): { ratio: Ratio; programme: string; kind: 'airline' | 'hotel' } | null {
  for (const kind of ['airline', 'hotel'] as const) {
    const list = numberedRoutes(index, card, when).filter((r) => r.kind === kind && r.tier === 'confirmed').sort(compareRoutes(index, when, nameOf(index)))
    const top = list[0]
    const t = top ? termsAt(index, top, when) : null
    if (top && t?.ratio) return { ratio: t.ratio, programme: top.programme, kind }
  }
  return null
}

/** The one number the card page leads with. */
export function heroFigure(index: DataIndex, card: string): HeroFigure {
  const routes = numberedRoutes(index, card)
  const progs = new Set(routes.map((r) => r.programme))
  if (progs.size === 0) return { kind: 'none' }
  const best = bestConfirmed(index, card)
  if (progs.size < HERO_BREADTH_MIN && best) return { kind: 'rate', ratio: best.ratio, programme: best.programme, programmes: progs.size, unit: best.kind }
  return {
    kind: 'programmes',
    value: progs.size,
    of: index.programmes.length,
    airlines: routes.filter((r) => r.kind === 'airline').length,
    hotels: routes.filter((r) => r.kind === 'hotel').length,
  }
}

// ---------------------------------------------------------------------------
// Alliance fit and character
// ---------------------------------------------------------------------------

export interface FitBar {
  group: FitGroup
  /** Programmes this card reaches with a number. */
  reached: number
  /** Programmes in the group that we track. */
  total: number
  /** Best units per point in the group, or null. */
  best: Ratio | null
  bestTier: Tier | null
}

export function allianceFit(index: DataIndex, card: string, when: When = 'today'): FitBar[] {
  const routes = numberedRoutes(index, card, when)
  return FIT_GROUPS.map((group) => {
    const total = index.programmes.filter((p) => fitGroupOf(index, p.slug) === group).length
    const mine = routes.filter((r) => fitGroupOf(index, r.programme) === group).sort(compareRoutes(index, when))
    const t = mine[0] ? termsAt(index, mine[0], when) : null
    return { group, reached: mine.length, total, best: t?.ratio ?? null, bestTier: mine[0]?.tier ?? null }
  })
}

const FIT_WORD: Record<FitGroup, string> = { 'Star Alliance': 'Star Alliance', oneworld: 'oneworld', SkyTeam: 'SkyTeam', Unaligned: 'unaligned-airline', Hotels: 'hotel' }

/**
 * One sentence on the card's character, from computed facts only:
 * "A wide card, Star Alliance leaning: 27 programmes, every one drawing on one of two shared yearly allowances."
 */
export function cardCharacter(index: DataIndex, card: string): string {
  const c = index.card(card)
  if (!c) return ''
  const routes = numberedRoutes(index, card)
  const n = new Set(routes.map((r) => r.programme)).size
  if (n === 0) {
    return unconfirmedRoutes(index, card).length
      ? `We could not confirm any transfer from this card, so we show no numbers for it.`
      : `${c.pointsName} from this card do not move to any airline or hotel programme we track.`
  }
  const breadth = n >= 15 ? 'A wide' : n >= 6 ? 'A broad' : n >= 2 ? 'A focused' : 'A single-route'
  const fit = allianceFit(index, card).filter((f) => f.reached > 0).sort((a, b) => b.reached - a.reached)
  const lean = n >= 2 && fit.length > 1 && fit[0].reached > fit[1].reached ? `, ${FIT_WORD[fit[0].group]} leaning` : n >= 2 && fit.length > 1 ? ', evenly spread' : ''
  const shared = allowancesForCard(index, card).filter((a) => a.allowance.shared && a.programmes.length >= 2)
  const inShared = routes.filter((r) => shared.some((a) => a.programmes.includes(r.programme))).length
  const noMax = routes.filter((r) => r.caps !== null && r.caps.length === 0).length
  let caps = ''
  if (shared.length && inShared === routes.length) {
    const period = shared.every((a) => a.allowance.period === 'month') ? 'monthly' : 'yearly'
    caps = shared.length === 1 ? `, every one drawing on one shared ${period} allowance` : `, every one drawing on one of ${numberWord(shared.length)} shared ${period} allowances`
  } else if (shared.length && inShared > 0) {
    caps = `, ${formatNumber(inShared)} of them sharing one allowance`
  } else if (noMax === routes.length) {
    caps = n === 1 ? ', with no maximum' : ', none with a maximum'
  }
  const reported = routes.filter((r) => r.tier === 'reported').length
  const tier = reported === routes.length ? ' Its rates are reported, not published by the bank.' : reported > routes.length / 2 ? ' Most of its rates are reported, not published by the bank.' : ''
  const what = n === 1 ? `one programme, ${index.programme(routes[0].programme)?.name ?? routes[0].programme}` : `${formatNumber(n)} programmes`
  return `${breadth} card${n === 1 ? '' : lean}: ${what}${caps}.${tier}`
}

// ---------------------------------------------------------------------------
// What limited a transfer, in words
// ---------------------------------------------------------------------------

/** "The Group A allowance lets 30,000 EDGE Miles through this year", "Below the 500-point minimum", or null when nothing cut the transfer. */
export function limitText(index: DataIndex, r: TransferResult, pointsName: string): string | null {
  if (r.status !== 'ok') return null
  const parts: string[] = []
  for (const l of r.limits) {
    if (l.kind === 'allowance') {
      const a = r.allowances.find((s) => s.allowance.id === l.allowanceId)?.allowance
      if (!a) continue
      const who = a.counts === 'programme_units' ? 'The programme’s own limit' : a.shared && a.group ? `The Group ${a.group} allowance` : a.shared ? 'The shared allowance' : 'The cap'
      parts.push(`${who} (${allowanceText(a, pointsName)}) lets ${formatNumber(l.allowed)} ${pointsName} through`)
    } else if (l.kind === 'step') {
      parts.push(`Points move in steps of ${formatNumber(l.step)}, so ${formatNumber(l.dropped)} stay behind`)
    } else if (l.kind === 'minimum') {
      parts.push(l.points !== null ? `Below the minimum of ${formatNumber(l.points)} ${pointsName}, so nothing moves` : `Below the programme’s minimum of ${formatNumber(l.programmeUnits ?? 0)}, so nothing moves`)
    }
  }
  return parts.length ? `${parts.join('. ')}.` : null
}

/** "Arrives in a day" style is calc/labels; this is the exact allowance line for a route on a date. */
export function routeAllowanceLines(index: DataIndex, route: Route, card: string, pointsName: string, when: When): string[] {
  const t = termsAt(index, route, when)
  if (t.status !== 'ok') return []
  if (t.caps === null) return ['No cap stated']
  if (t.caps.length === 0) return ['No maximum']
  const lines = allowancesFor(route, card, t.caps).map((a) => `${allowanceText(a, pointsName)}. ${allowanceScope(a)}`)
  for (const c of t.caps.filter((c) => c.period === 'transaction')) lines.push(`${formatNumber(c.amount)} ${capUnit(c.unit, c.counts, pointsName)} per transfer`)
  return lines
}

// ---------------------------------------------------------------------------
// FAQ additions (cardFaq covers reach, best rate and changes)
// ---------------------------------------------------------------------------

/** "Is there a cap?" and "Is there a minimum?", answered from the data. */
export function moreFaq(index: DataIndex, card: string): Faq[] {
  const c = index.card(card)
  const routes = numberedRoutes(index, card)
  if (!c || !routes.length) return []
  const out: Faq[] = []
  const allowances = allowancesForCard(index, card)
  const shared = allowances.filter((a) => a.allowance.shared && a.programmes.length >= 2)
  const noMax = routes.filter((r) => r.caps !== null && r.caps.length === 0).length
  const noneStated = routes.filter((r) => r.caps === null).length
  let cap: string
  if (shared.length) {
    cap = `Yes. ${shared.map((a) => `${allowanceText(a.allowance, c.pointsName)}, shared by ${formatNumber(a.programmes.length)} partners`).join('; ')}. Sending to one partner leaves less for the others in the same period.`
  } else if (allowances.length) {
    cap = `Some routes have one: ${allowances.slice(0, 3).map((a) => `${allowanceText(a.allowance, c.pointsName)} to ${a.programmes.map((p) => index.programme(p)?.name ?? p).join(', ')}`).join('; ')}.`
  } else if (noMax === routes.length) {
    cap = 'The bank states no maximum on any route from this card.'
  } else {
    cap = noneStated === routes.length ? 'No cap is stated for any route from this card.' : 'No yearly or monthly cap is stated for these routes.'
  }
  out.push({ question: `Is there a cap on ${c.name} transfers?`, answer: cap })
  const mins = routes.map((r) => r.min?.points).filter((m): m is number => typeof m === 'number')
  if (mins.length) {
    const lo = Math.min(...mins)
    const hi = Math.max(...mins)
    out.push({
      question: `What is the smallest transfer from ${c.name}?`,
      answer: lo === hi ? `${formatNumber(lo)} ${c.pointsName} on every route that states a minimum.` : `From ${formatNumber(lo)} to ${formatNumber(hi)} ${c.pointsName}, depending on the programme.`,
    })
  }
  return out
}

// ---------------------------------------------------------------------------
// Bank pages
// ---------------------------------------------------------------------------

/** Two or three sentences on how transfers work at a bank, generated from its routes (no evidence text). */
export function bankHowItWorks(index: DataIndex, bank: string): string[] {
  const b = index.bank(bank)
  if (!b) return []
  const short = bankShortName(b.name)
  const stats = bankStats(index, bank)
  const cards = index.cards.filter((c) => c.bank === bank)
  const out: string[] = []
  if (stats.cardsThatTransfer === 0) return [`None of the ${short} cards we track move points to an airline or hotel programme.`]
  const reach = stats.programmes === 1 ? 'one programme between them' : `${formatNumber(stats.programmes)} programmes between them`
  const who = stats.cardsThatTransfer === stats.cards
    ? (stats.cards === 2 ? `Both ${short} cards we track` : `All ${formatNumber(stats.cards)} ${short} cards we track`)
    : `${formatNumber(stats.cardsThatTransfer)} of the ${formatNumber(stats.cards)} ${short} cards we track`
  out.push(`${who} move points to airline or hotel programmes, ${reach}.`)

  const allowances = cards.flatMap((c) => allowancesForCard(index, c.slug))
  const shared = allowances.filter((a) => a.allowance.shared && a.programmes.length >= 2)
  const groups = new Set(shared.map((a) => a.allowance.group).filter(Boolean))
  if (groups.size >= 2) {
    out.push(`Partners sit in ${numberWord(groups.size)} groups, and each card has one yearly allowance per group that every partner in it shares, so a transfer to one partner leaves less for the rest of its group.`)
  } else if (shared.length) {
    const a = shared[0].allowance
    const withShared = new Set(shared.map((x) => x.allowance.card)).size
    const period = a.period === 'month' ? 'monthly' : 'yearly'
    out.push(withShared >= stats.cardsThatTransfer
      ? `Transfers draw on one ${period} allowance per card${a.sharedWith ? `, shared by ${a.sharedWith}` : ''}.`
      : `On ${numberWord(withShared)} of these cards, transfers draw on a ${period} allowance${a.sharedWith ? ` shared by ${a.sharedWith}` : ''}; the others state none.`)
  } else {
    const routes = index.data.routes.filter((r) => r.bank === bank && r.tier !== 'unconfirmed')
    const noMax = routes.filter((r) => r.caps !== null && r.caps.length === 0).length
    const capped = routes.filter((r) => (index.capTerms(r.caps) ?? []).length > 0).length
    if (noMax === routes.length) out.push('The bank states no maximum on any of these routes.')
    else if (capped > 0) out.push(`${formatNumber(capped)} of ${formatNumber(routes.length)} routes carry a cap of their own; the rest state none.`)
    else out.push('No yearly or monthly cap is stated on any of these routes.')
  }

  const routes = index.data.routes.filter((r) => r.bank === bank && r.tier !== 'unconfirmed')
  const mins = routes.map((r) => r.min?.points).filter((m): m is number => typeof m === 'number')
  const days = routes.map((r) => maxDays(r.time)).filter((d): d is number => d !== null)
  const bits: string[] = []
  if (mins.length) {
    const lo = Math.min(...mins)
    const hi = Math.max(...mins)
    bits.push(lo === hi ? `the smallest transfer is ${formatNumber(lo)} points` : `the smallest transfer is ${formatNumber(lo)} to ${formatNumber(hi)} points depending on the card and partner`)
  }
  if (days.length) {
    const hi = Math.max(...days)
    bits.push(hi <= 1 ? 'transfers arrive within a day' : `transfers can take up to ${formatNumber(Math.ceil(hi))} days`)
  }
  const reported = stats.reported / Math.max(1, stats.confirmed + stats.reported)
  let s = bits.length ? `${bits.join(', and ')}.` : ''
  if (s) s = s.charAt(0).toUpperCase() + s.slice(1)
  if (reported > 0.5) s = `${s}${s ? ' ' : ''}Most of these rates are reported rather than published by the bank.`
  else if (stats.reported === 0 && stats.confirmed > 0) s = `${s}${s ? ' ' : ''}Every rate here is published by the bank.`
  if (s) out.push(s)
  return out
}

/** A bank's cards, most programmes first (cards with no transfers last). */
export function bankCardsByReach(index: DataIndex, bank: string): { slug: string; programmes: number }[] {
  return index.cards
    .filter((c) => c.bank === bank)
    .map((c, i) => ({ slug: c.slug, programmes: new Set(numberedRoutes(index, c.slug).map((r) => r.programme)).size, i, featured: c.featured }))
    .sort((a, b) => b.programmes - a.programmes || Number(b.featured) - Number(a.featured) || a.i - b.i)
    .map(({ slug, programmes }) => ({ slug, programmes }))
}

/** Programmes reached across a bank's cards, each with how many of its cards reach it. */
export function bankProgrammes(index: DataIndex, bank: string): { programme: string; cards: number; group: FitGroup }[] {
  const map = new Map<string, number>()
  for (const c of index.cards.filter((x) => x.bank === bank)) {
    for (const r of numberedRoutes(index, c.slug)) map.set(r.programme, (map.get(r.programme) ?? 0) + 1)
  }
  return [...map.entries()]
    .map(([programme, cards]) => ({ programme, cards, group: fitGroupOf(index, programme) }))
    .sort((a, b) => FIT_GROUPS.indexOf(a.group) - FIT_GROUPS.indexOf(b.group) || b.cards - a.cards || (index.programme(a.programme)?.name ?? '').localeCompare(index.programme(b.programme)?.name ?? ''))
}

// ---------------------------------------------------------------------------
// Card index entries (slim and serialisable, for the client filter)
// ---------------------------------------------------------------------------

export type SourceClass = 'published' | 'reported' | 'none'

export interface IndexEntry {
  slug: string
  name: string
  bank: string
  pointsName: string
  featured: boolean
  availability: 'open' | 'closed' | 'invitation'
  /** Programmes reached with a number. */
  programmes: string[]
  groups: FitGroup[]
  change: string | null
  /** "published": at least one rate published by the bank; "reported": numbers, none published; "none": no numbers. */
  source: SourceClass
  /** "1 EDGE Mile becomes 2 miles" and where, or null. */
  best: { words: string; ratio: string; programme: string; tier: Tier } | null
}

export function indexEntry(index: DataIndex, card: string): IndexEntry {
  const c = index.card(card)
  if (!c) throw new Error(`unknown card ${card}`)
  const routes = numberedRoutes(index, card)
  const order = compareRoutes(index, 'today')
  const airline = routes.filter((r) => r.kind === 'airline').sort(order)
  const top = airline[0] ?? routes.filter((r) => r.kind === 'hotel').sort(order)[0]
  const confirmedTop = bestConfirmed(index, card)
  // The best confirmed rate leads unless a reported one is strictly better.
  const pick = top && confirmedTop && top.tier !== 'confirmed' && top.ratio && perPoint(top.ratio) <= perPoint(confirmedTop.ratio) ? index.route(card, confirmedTop.programme) ?? top : top
  return {
    slug: c.slug,
    name: c.name,
    bank: c.bank,
    pointsName: c.pointsName,
    featured: c.featured,
    availability: c.availability,
    programmes: [...new Set(routes.map((r) => r.programme))],
    groups: FIT_GROUPS.filter((g) => routes.some((r) => fitGroupOf(index, r.programme) === g)),
    change: changeDates(index, [card])[0] ?? null,
    source: routes.length === 0 ? 'none' : routes.some((r) => r.tier === 'confirmed') ? 'published' : 'reported',
    best: pick && pick.ratio ? {
      words: describeRatio(pick.ratio, c.pointsName, pick.kind),
      ratio: ratioText(pick.ratio),
      programme: index.programme(pick.programme)?.shortName || index.programme(pick.programme)?.name || pick.programme,
      tier: pick.tier,
    } : null,
  }
}

/** Every card for the index, by bank (data order), flagship cards first, then by reach. */
export function indexEntries(index: DataIndex): IndexEntry[] {
  const banks = index.banks.map((b) => b.slug)
  return index.cards
    .map((c, i) => ({ e: indexEntry(index, c.slug), i }))
    .sort((a, b) => banks.indexOf(a.e.bank) - banks.indexOf(b.e.bank) || Number(b.e.featured) - Number(a.e.featured) || (a.e.featured ? a.i - b.i : b.e.programmes.length - a.e.programmes.length || a.i - b.i))
    .map((x) => x.e)
}

export interface CardFilter {
  q: string
  banks: string[]
  programme: string | null
  groups: FitGroup[]
  change: boolean
  source: SourceClass | null
}

export const EMPTY_FILTER: CardFilter = { q: '', banks: [], programme: null, groups: [], change: false, source: null }

export function isEmptyFilter(f: CardFilter): boolean {
  return !f.q.trim() && !f.banks.length && !f.programme && !f.groups.length && !f.change && !f.source
}

/** True when the entry passes the filter, ignoring one facet (for counts beside that facet's options). */
export function passes(e: IndexEntry, f: CardFilter, programmeNames: Record<string, string>, ignore?: keyof CardFilter): boolean {
  if (ignore !== 'banks' && f.banks.length && !f.banks.includes(e.bank)) return false
  if (ignore !== 'programme' && f.programme && !e.programmes.includes(f.programme)) return false
  if (ignore !== 'groups' && f.groups.length && !f.groups.every((g) => e.groups.includes(g))) return false
  if (ignore !== 'change' && f.change && !e.change) return false
  if (ignore !== 'source' && f.source && e.source !== f.source) return false
  if (ignore !== 'q' && f.q.trim()) {
    const hay = `${e.name} ${e.bank} ${e.pointsName} ${e.programmes.map((p) => programmeNames[p] ?? p).join(' ')}`.toLowerCase()
    if (!f.q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))) return false
  }
  return true
}

/** Query string for a filter (only what is set), and back. */
export function filterToQuery(f: CardFilter): string {
  const p = new URLSearchParams()
  if (f.q.trim()) p.set('q', f.q.trim())
  if (f.banks.length) p.set('bank', f.banks.join(','))
  if (f.programme) p.set('reaches', f.programme)
  if (f.groups.length) p.set('alliance', f.groups.map((g) => g.toLowerCase().replace(/\s+/g, '-')).join(','))
  if (f.change) p.set('changing', '1')
  if (f.source) p.set('source', f.source)
  return p.toString()
}

export function filterFromQuery(search: string, known: { banks: string[]; programmes: string[] }): CardFilter {
  const p = new URLSearchParams(search)
  const list = (k: string) => (p.get(k) ?? '').split(',').filter(Boolean)
  const groups = list('alliance').map((s) => FIT_GROUPS.find((g) => g.toLowerCase().replace(/\s+/g, '-') === s)).filter((g): g is FitGroup => Boolean(g))
  const source = p.get('source')
  return {
    q: p.get('q') ?? '',
    banks: list('bank').filter((b) => known.banks.includes(b)),
    programme: known.programmes.includes(p.get('reaches') ?? '') ? p.get('reaches') : null,
    groups,
    change: p.get('changing') === '1',
    source: source === 'published' || source === 'reported' || source === 'none' ? source : null,
  }
}

/** "Best rate" words for a hero rate figure: "2 miles for every EDGE Mile". */
export function rateHeadline(ratio: Ratio, kind: 'airline' | 'hotel'): string {
  return `${formatNumber(ratio[1])} ${unitWord(kind, ratio[1])} for ${ratio[0] === 1 ? 'every point' : `every ${formatNumber(ratio[0])} points`}`
}

/** The soonest announced change on a card, any kind, with its date words. */
export function changeLine(index: DataIndex, card: string): { effective: string; text: string; kind: string; date: string } | null {
  const n = [...index.notices(card)].sort((a, b) => a.effective.localeCompare(b.effective))[0]
  return n ? { effective: n.effective, text: n.text, kind: n.kind, date: formatDate(n.effective) } : null
}

/**
 * "Reaches the same programmes", as the card page shows it: cards from other
 * banks first (the best of each bank before a bank's second card), then
 * same-bank cards that differ (a better rate or more programmes), up to
 * `limit` in all. Same-bank cards with identical reach and rates are named
 * once in a line instead of filling the shelf. Catch-all entries are left out.
 */
export function similarForPage(index: DataIndex, card: string, limit = 6): { shown: Overlap[]; identicalSiblings: string[] } {
  const c = index.card(card)
  if (!c) return { shown: [], identicalSiblings: [] }
  const all = similarCards(index, card, 'today', index.cards.length).filter((o) => !o.other.endsWith('-other-eligible-cards'))
  const bankOf = (o: Overlap) => index.card(o.other)?.bank ?? ''
  const same = all.filter((o) => bankOf(o) === c.bank)
  const identicalSiblings = same.filter((o) => o.share === 1 && !o.better.length && !o.adds.length).map((o) => o.other)
  const siblings = same.filter((o) => !identicalSiblings.includes(o.other))
  const byBank = new Map<string, Overlap[]>()
  for (const o of all.filter((x) => bankOf(x) !== c.bank)) byBank.set(bankOf(o), [...(byBank.get(bankOf(o)) ?? []), o])
  const others: Overlap[] = []
  for (let round = 0; others.length < limit && [...byBank.values()].some((l) => l.length > round); round++) {
    for (const list of byBank.values()) if (list[round] && others.length < limit) others.push(list[round])
  }
  const sib = siblings.slice(0, Math.max(2, limit - others.length))
  return { shown: [...others.slice(0, limit - Math.min(sib.length, 2)), ...sib.slice(0, 2)].slice(0, limit), identicalSiblings }
}
