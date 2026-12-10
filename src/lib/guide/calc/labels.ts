// Human units for the terms of a route: "Arrives within a day", "Small
// minimum", "Shared across 18 partners". Words where a number would be false
// precision; the exact terms (route.time, route.min, the allowance) are always
// shown beside them. Thresholds are exported and tested.

import type { DataIndex } from './data'
import { allowancesFor, termsAt } from './transfer'
import { formatNumber } from './format'
import type { MinTerms, Route, When } from './types'

export interface Pill {
  /** The words. */
  text: string
  /** How it reads for the cardholder: good (fast, small, no cap), neutral, or a caution. */
  tone: 'good' | 'neutral' | 'caution'
}

/** Days at or under which a transfer reads as fast / a few days / within a week. */
export const TIME_FAST_DAYS = 1
export const TIME_FEW_DAYS = 3
export const TIME_WEEK_DAYS = 7

/** The longest wait a transfer-time text states, in days (hours count as fractions). Null when it states none. */
export function maxDays(text: string | null): number | null {
  if (!text) return null
  const t = text.toLowerCase()
  let max: number | null = null
  const take = (n: number) => { max = max === null ? n : Math.max(max, n) }
  for (const m of t.matchAll(/(\d+)(?:\s*-\s*(\d+))?\s*(working\s+)?(hours?|days?|weeks?)/g)) {
    const n = Number(m[2] ?? m[1])
    const unit = m[4]
    take(unit.startsWith('hour') ? n / 24 : unit.startsWith('week') ? n * 7 : n)
  }
  if (max === null && /\b(instant|immediate)/.test(t)) take(0)
  return max
}

/** "Arrives within a day", "In a few days", "Within a week", "Can take up to 21 days". */
export function timePill(text: string | null): Pill | null {
  const d = maxDays(text)
  if (d === null) return null
  if (d <= TIME_FAST_DAYS) return { text: 'Arrives within a day', tone: 'good' }
  if (d <= TIME_FEW_DAYS) return { text: 'Arrives in a few days', tone: 'neutral' }
  if (d <= TIME_WEEK_DAYS) return { text: 'Arrives within a week', tone: 'neutral' }
  return { text: `Can take up to ${formatNumber(d)} days`, tone: 'caution' }
}

/**
 * The bank's exact transfer time, to show beside the pill, or null when it
 * would only repeat the pill ("Can take up to 21 days" beside "Up to 21
 * days"). Kept when it adds something, such as "working days".
 */
export function exactTimeNote(text: string | null): string | null {
  if (!text) return null
  const pill = timePill(text)
  if (!pill) return text
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  const words = norm(text).split(' ').filter((w) => !['up', 'to', 'can', 'take', 'takes', 'within', 'arrives', 'in', 'a', 'of'].includes(w))
  const pillWords = new Set(norm(pill.text).split(' ').map((w) => (w === 'day' ? 'days' : w)))
  const adds = words.filter((w) => !pillWords.has(w === 'day' ? 'days' : w))
  return adds.length ? text : null
}

/** Minimums at or under which a transfer's minimum reads as small or modest (card points). */
export const MIN_SMALL = 1_000
export const MIN_MODEST = 2_500

/** "Small minimum", "Modest minimum", "Large minimum", plus "Moves in steps of 2,000" when the bank sets a step. */
export function minimumPills(min: MinTerms | null): Pill[] {
  if (!min || min.points === null) return []
  const pills: Pill[] = [
    min.points <= MIN_SMALL ? { text: 'Small minimum', tone: 'good' } : min.points <= MIN_MODEST ? { text: 'Modest minimum', tone: 'neutral' } : { text: 'Large minimum', tone: 'caution' },
  ]
  if (min.multipleOf && min.multipleOf > 1) pills.push({ text: `Moves in steps of ${formatNumber(min.multipleOf)}`, tone: 'neutral' })
  return pills
}

/** "No maximum", "No cap stated", "Shared across 18 partners", "Monthly cap", "Yearly cap for this partner". */
export function capPills(index: DataIndex, route: Route, card: string, when: When = 'today'): Pill[] {
  const t = termsAt(index, route, when)
  if (t.status !== 'ok') return []
  if (t.caps === null) return [{ text: 'No cap stated', tone: 'neutral' }]
  if (t.caps.length === 0) return [{ text: 'No maximum', tone: 'good' }]
  const pills: Pill[] = []
  for (const a of allowancesFor(route, card, t.caps)) {
    if (a.counts === 'programme_units') {
      pills.push({ text: `Programme takes at most ${formatNumber(a.amount)} a year`, tone: 'caution' })
      continue
    }
    const sharing = a.shared ? index.routesForCard(card).filter((r) => allowancesFor(r, card, termsAt(index, r, when).caps).some((b) => b.id === a.id)).length : 1
    pills.push(a.shared && sharing > 1 ? { text: `Shared across ${formatNumber(sharing)} partners`, tone: 'caution' } : { text: `${a.period === 'month' ? 'Monthly' : 'Yearly'} cap for this partner`, tone: 'neutral' })
    if (a.period === 'month') pills.push({ text: 'Resets monthly', tone: 'neutral' })
  }
  if (t.caps.some((c) => c.period === 'transaction')) pills.push({ text: 'Per-transfer limit', tone: 'neutral' })
  return pills
}
