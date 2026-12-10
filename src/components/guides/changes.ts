// Announced changes, read from the client bundle: the notices (rates, fees,
// pooling) and the dated rates on routes. Pure, so /changes, the change
// guides and their tests share one reading. A new notice or a new dated rate
// in the data shows up here with no new code.

import {
  allowancesFor, termsAt, transfer,
  type Allowance, type ClientNotice, type DataIndex, type Group, type Ledger, type Ratio, type Route, type Tier,
} from '@/lib/guide/calc'
import { allowanceText, daysBetween, formatDate, formatNumber, perPoint, ratioText } from '@/lib/guide/calc/format'

/** Partners of one card that share today's rate, the rate after the change, and a group. */
export interface ChangeBand {
  key: string
  group: Group | null
  before: Ratio
  /** Null: the notice covers the group but does not clearly name these partners, so no new rate. */
  after: Ratio | null
  /** after / before in units per point (0.25: a quarter as many). Null when `after` is null. */
  factor: number | null
  tier: Tier
  programmes: string[]
}

/** One yearly or monthly allowance, before and after the change, and what it yields at its best rate. */
export interface AllowanceShift {
  key: string
  group: Group | null
  before: Allowance | null
  after: Allowance | null
  /** The partner with the best rate on this allowance today, and after. */
  bestBefore: { programme: string; ratio: Ratio } | null
  bestAfter: { programme: string; ratio: Ratio } | null
  /** Units a full allowance becomes at the best rate today, and after (null: no number). */
  fullBefore: number | null
  fullAfter: number | null
  /** The allowance runs by calendar year (so the unused part of this year's ends on 31 December). */
  calendarYear: boolean
}

export interface CardChange {
  card: string
  effective: string
  changeIds: string[]
  bands: ChangeBand[]
  allowances: AllowanceShift[]
}

export type ChangeKind = ClientNotice['kind']

export interface ChangeEvent {
  /** Stable anchor: "axis-atlas-2027-01-01-transfer". */
  id: string
  effective: string
  kind: ChangeKind
  cards: string[]
  text: string
  /** The computed before and after, for a rate change on one card. */
  transfer: CardChange | null
}

const KIND_ORDER: Record<ChangeKind, number> = { transfer: 0, pooling: 1, fee: 2 }


function bestOn(index: DataIndex, card: string, routes: Route[], when: string, allowanceId: string | null, group: Group | null) {
  // Best rate first; at the same rate, confirmed before reported, then airlines before hotels, then data order.
  const candidates = routes.flatMap((r) => {
    const t = termsAt(index, r, when)
    if (t.status !== 'ok' || !t.ratio) return []
    const onIt = allowanceId ? allowancesFor(r, card, t.caps).some((a) => a.id === allowanceId) : r.group === group
    return onIt ? [{ programme: r.programme, ratio: t.ratio, tier: r.tier, kind: r.kind }] : []
  })
  candidates.sort((a, b) => perPoint(b.ratio) - perPoint(a.ratio) || Number(a.tier !== 'confirmed') - Number(b.tier !== 'confirmed') || Number(a.kind !== 'airline') - Number(b.kind !== 'airline'))
  return candidates[0] ?? null
}

/** The computed before and after of a card's rate change on one date. */
export function cardChange(index: DataIndex, card: string, effective: string): CardChange | null {
  const routes = index.routesForCard(card).filter((r) => r.change && r.change.effective === effective)
  if (routes.length === 0) return null
  const bands = new Map<string, ChangeBand>()
  for (const r of routes) {
    const before = termsAt(index, r, 'today').ratio
    if (!before) continue
    const after = termsAt(index, r, effective).ratio
    const key = `${r.group ?? '-'}|${before.join(':')}|${after ? after.join(':') : 'unclear'}|${r.tier}`
    const band = bands.get(key) ?? { key, group: r.group, before, after, factor: after ? perPoint(after) / perPoint(before) : null, tier: r.tier, programmes: [] }
    band.programmes.push(r.programme)
    bands.set(key, band)
  }
  const name = (s: string) => index.programme(s)?.name.replace(/^the\s+/i, '') ?? s
  const bandList = [...bands.values()]
    .map((b) => ({ ...b, programmes: b.programmes.sort((x, y) => name(x).localeCompare(name(y))) }))
    // Group A first, then the partners cut most, then the ones with no new rate.
    .sort((a, b) => (a.group ?? 'Z').localeCompare(b.group ?? 'Z') || (a.factor ?? 2) - (b.factor ?? 2) || perPoint(b.before) - perPoint(a.before))

  // Allowances: one shift per group (or per allowance when there is no group).
  const all = index.routesForCard(card)
  const shifts = new Map<string, AllowanceShift>()
  const cardPointsAllowance = (r: Route, when: string) => {
    const t = termsAt(index, r, when)
    return t.status === 'ok' ? allowancesFor(r, card, t.caps).find((a) => a.counts === 'card_points') ?? null : null
  }
  for (const group of [...new Set(routes.map((r) => r.group))]) {
    const inGroup = routes.filter((r) => r.group === group)
    const before = inGroup.map((r) => cardPointsAllowance(r, 'today')).find(Boolean) ?? null
    const after = inGroup.map((r) => cardPointsAllowance(r, effective)).find(Boolean) ?? null
    const bestBefore = bestOn(index, card, all, 'today', before?.id ?? null, group)
    const bestAfter = bestOn(index, card, all, effective, null, group)
    shifts.set(`group:${group ?? '-'}`, {
      key: `group:${group ?? '-'}`, group, before, after,
      bestBefore: bestBefore ? { programme: bestBefore.programme, ratio: bestBefore.ratio } : null,
      bestAfter: bestAfter ? { programme: bestAfter.programme, ratio: bestAfter.ratio } : null,
      fullBefore: before && bestBefore ? transfer(index, card, bestBefore.programme, before.amount, 'today').miles : null,
      fullAfter: after && bestAfter ? transfer(index, card, bestAfter.programme, after.amount, effective).miles : null,
      calendarYear: Boolean(before && before.period === 'year' && /calendar year/i.test(before.per ?? '')),
    })
  }
  const allowances = [...shifts.values()].sort((a, b) => (a.group ?? 'Z').localeCompare(b.group ?? 'Z'))
  return { card, effective, changeIds: [...new Set(routes.map((r) => r.change!.id))], bands: bandList, allowances }
}

/** Every announced change, soonest first: rate changes with their computed before and after, then pooling and fees. */
export function announcedChanges(index: DataIndex): ChangeEvent[] {
  const events: ChangeEvent[] = []
  const seen = new Set<string>()
  for (const n of index.data.notices) {
    for (const card of n.kind === 'transfer' ? n.cards : [n.cards.join('+')]) {
      const cards = n.kind === 'transfer' ? [card] : n.cards
      const id = `${cards.join('-')}-${n.effective}-${n.kind}`
      if (seen.has(id)) continue
      seen.add(id)
      events.push({ id, effective: n.effective, kind: n.kind, cards, text: n.text, transfer: n.kind === 'transfer' ? cardChange(index, card, n.effective) : null })
    }
  }
  // Dated rates with no notice text still count as a change.
  for (const r of index.data.routes) {
    if (!r.change) continue
    for (const card of r.cards) {
      const id = `${card}-${r.change.effective}-transfer`
      if (seen.has(id)) continue
      seen.add(id)
      events.push({ id, effective: r.change.effective, kind: 'transfer', cards: [card], text: '', transfer: cardChange(index, card, r.change.effective) })
    }
  }
  const order = new Map(index.cards.map((c, i) => [c.slug, i]))
  return events.sort((a, b) => a.effective.localeCompare(b.effective) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || (order.get(a.cards[0]) ?? 0) - (order.get(b.cards[0]) ?? 0))
}

export type ChangeStatus = 'ahead' | 'today' | 'past'

/** Where a change stands on `today` (the build date on the server, the reader's date after hydration). */
export function changeStatus(effective: string, today: string): ChangeStatus {
  return effective > today ? 'ahead' : effective === today ? 'today' : 'past'
}

/** "changes on" before the date, "changed on" from it. */
export function changeVerb(effective: string, today: string, subject: 'singular' | 'plural' = 'plural'): string {
  if (effective > today) return subject === 'singular' ? 'changes on' : 'change on'
  return 'changed on'
}

/** "From 1 Jan 2027" before the date, "Since 1 Jan 2027" after. */
export function fromOrSince(effective: string, today: string): string {
  return `${effective > today ? 'From' : 'Since'} ${formatDate(effective)}`
}

/** The next date on which something changes (on or after today), or null. */
export function nextChangeDate(events: ChangeEvent[], today: string): string | null {
  return events.map((e) => e.effective).filter((d) => d >= today).sort()[0] ?? null
}

/** Days from today to the date (0 on the day). */
export function daysUntil(effective: string, today: string): number {
  return daysBetween(today, effective)
}

/** "a quarter as many", "half as many", "three quarters as many". Null for no change or no number. */
export function fractionWords(factor: number | null): string | null {
  if (factor === null || factor === 1) return null
  const known: [number, string][] = [[1 / 4, 'a quarter as many'], [1 / 3, 'a third as many'], [1 / 2, 'half as many'], [2 / 3, 'two thirds as many'], [3 / 4, 'three quarters as many'], [2, 'twice as many']]
  for (const [v, w] of known) if (Math.abs(v - factor) < 1e-9) return w
  return factor < 1 ? `${Math.round(factor * 100)} per cent as many` : `${Math.round(factor * 100)} per cent as many`
}

/** What a balance becomes on one band's first partner, today and after (null after: no new rate). */
export function bandYield(index: DataIndex, card: string, band: ChangeBand, points: number, effective: string, ledger: Ledger = {}) {
  const programme = band.programmes[0]
  const today = transfer(index, card, programme, points, 'today', { ledger })
  const after = band.after ? transfer(index, card, programme, points, effective) : null
  return { programme, today, after }
}

/**
 * The arithmetic of acting before the date on one allowance: with `used`
 * already moved this period, what is left today and what it yields at today's
 * best rate; and what the same points yield from the date (from a fresh
 * allowance, when the period resets on the change date).
 */
export function beforeTheDate(index: DataIndex, card: string, shift: AllowanceShift, points: number, used: number, effective: string) {
  if (!shift.before || !shift.bestBefore) return null
  const ledger: Ledger = { [shift.before.id]: Math.max(0, used) }
  const now = transfer(index, card, shift.bestBefore.programme, points, 'today', { ledger })
  const later = shift.bestAfter ? transfer(index, card, shift.bestAfter.programme, now.pointsUsed, effective) : null
  return {
    left: Math.max(0, shift.before.amount - Math.max(0, used)),
    now,
    later,
    /** The change date starts a new allowance (a calendar-year cap and a 1 January date). */
    freshOnDate: shift.calendarYear && effective.endsWith('-01-01'),
  }
}

const KIND_WORDS: Record<ChangeKind, string> = { transfer: 'transfer rates', pooling: 'rules for combining points', fee: 'annual fee' }

/** "Axis Atlas transfer rates", "Axis Magnus for Burgundy annual fee". */
export function eventLabel(index: DataIndex, e: ChangeEvent): string {
  return `${e.cards.map((c) => index.card(c)?.name ?? c).join(' and ')} ${KIND_WORDS[e.kind]}`
}

/** "Axis Atlas transfer rates change on 1 Jan 2027" before the date, "... changed on ..." from it. */
export function eventHeadline(index: DataIndex, e: ChangeEvent, today: string): string {
  return `${eventLabel(index, e)} ${changeVerb(e.effective, today, e.kind === 'fee' ? 'singular' : 'plural')} ${formatDate(e.effective)}`
}

export interface ChangesView {
  events: ChangeEvent[]
  /** The next date something changes, or null when nothing is ahead. */
  next: string | null
  /** The dates, soonest first, with where each stands. */
  dates: { date: string; status: ChangeStatus; events: ChangeEvent[] }[]
  upcoming: ChangeEvent[]
  past: ChangeEvent[]
}

/** Everything /changes shows, as of `today`. */
export function changesView(index: DataIndex, today: string): ChangesView {
  const events = announcedChanges(index)
  const dates = [...new Set(events.map((e) => e.effective))].sort().map((date) => ({ date, status: changeStatus(date, today), events: events.filter((e) => e.effective === date) }))
  return {
    events,
    next: nextChangeDate(events, today),
    dates,
    upcoming: events.filter((e) => changeStatus(e.effective, today) !== 'past'),
    past: events.filter((e) => changeStatus(e.effective, today) === 'past'),
  }
}

/** A band's job label: what the change does to it ("Group A: a quarter as many"), or that no new rate is given. */
export function bandJob(band: ChangeBand, deepest: boolean): string {
  const g = band.group ? `Group ${band.group}` : 'Partners'
  const words = fractionWords(band.factor)
  if (band.after === null) return `${g}: no new rate given`
  return `${g}: ${words ?? 'unchanged'}${deepest && words ? ', the deepest cut' : ''}`
}

/** A band's one-line verdict, from its rates and its allowance only. */
export function bandVerdict(index: DataIndex, card: string, band: ChangeBand, shift: AllowanceShift | null, effective: string): string {
  const c = index.card(card)
  const when = formatDate(effective)
  if (band.after === null) {
    return `At ${ratioText(band.before)} today; the notice gives one new ratio for the group without naming these partners, so we show no number from ${when}.`
  }
  const capBefore = shift?.before ? allowanceText(shift.before, c?.pointsName ?? 'points') : null
  const capAfter = shift?.after ? allowanceText(shift.after, c?.pointsName ?? 'points') : null
  const capLine = capBefore && capAfter
    ? capBefore === capAfter ? `from the same ${capBefore}` : `and the allowance falls from ${capBefore} to ${capAfter}`
    : ''
  const full = shift && shift.fullBefore !== null && shift.fullAfter !== null && band.before[0] === shift.bestBefore?.ratio[0] && band.before[1] === shift.bestBefore?.ratio[1]
    ? ` A full allowance makes ${formatNumber(shift.fullBefore)} today and ${formatNumber(shift.fullAfter)} after.` : ''
  return `${ratioText(band.before)} until ${when}, then ${ratioText(band.after)}${capLine ? `, ${capLine}` : ''}.${full}`
}
