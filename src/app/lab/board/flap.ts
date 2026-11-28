// Pure helpers for the departure board: the split-flap drum, board text and
// the facts each row shows. Nothing here estimates anything.

import type { LiveSeatState } from '@/lib/live-seats'
import type { TransferOption, TransferPath } from '../_kit/types'

/** Characters on each flap drum, in the order they turn past. */
export const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:+-/$%·₹→'

/**
 * The characters a flap shows on its way from `from` to `to` (excluding `from`,
 * ending on `to`). Real drums only turn forwards, so the path wraps; long paths
 * keep only the last `maxSteps` so a row settles quickly.
 */
export function drumPath(from: string, to: string, maxSteps = 10): string[] {
  if (from === to) return []
  const start = DRUM.indexOf(from)
  const end = DRUM.indexOf(to)
  if (end === -1) return [to]
  const path: string[] = []
  let index = start === -1 ? 0 : start
  for (let guard = 0; guard < DRUM.length; guard += 1) {
    index = (index + 1) % DRUM.length
    path.push(DRUM[index])
    if (index === end) break
  }
  return path.length > maxSteps ? path.slice(-maxSteps) : path
}

/** Upper-case text fitted to exactly `width` cells. */
export function fitText(text: string, width: number, align: 'left' | 'right' = 'left'): string {
  const upper = text.toUpperCase()
  const clipped = upper.length > width ? upper.slice(0, width) : upper
  return align === 'right' ? clipped.padStart(width, ' ') : clipped.padEnd(width, ' ')
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

/** 250:200 -> "5:4". */
export function ratioText(path: Pick<TransferPath, 'ratio_from' | 'ratio_to'>): string {
  const d = gcd(path.ratio_from, path.ratio_to) || 1
  return `${path.ratio_from / d}:${path.ratio_to / d}`
}

/** "instant", "24h", "2d", or "" when the programs don't say. */
export function transferTimeText(path: Pick<TransferPath, 'is_instant' | 'transfer_time_max_hrs'>): string {
  if (path.is_instant) return 'instant'
  if (!path.transfer_time_max_hrs) return ''
  return path.transfer_time_max_hrs <= 48 ? `${path.transfer_time_max_hrs}h` : `${Math.round(path.transfer_time_max_hrs / 24)}d`
}

/** "VIA CHASE UR 1:1 · INSTANT", "VIA CHASE UR 1:1 + AMEX MR 1:1", "IN YOUR ACCOUNT". */
export function viaText(option: TransferOption, shortName: (programId: string, fallback: string) => string): string {
  if (option.paths.length === 0) return option.miles_held > 0 ? 'in your account' : ''
  const parts = option.paths.map((p) => `${shortName(p.from_program_id, p.from_program_name)} ${ratioText(p)}`)
  if (option.paths.length === 1) {
    const time = transferTimeText(option.paths[0])
    return `via ${parts[0]}${time ? ` · ${time}` : ''}${option.miles_held > 0 ? ' + held' : ''}`
  }
  return `via ${parts.join(' + ')}${option.miles_held > 0 ? ' + held' : ''}`
}

/** Strongest bonus on any path, if one is running. */
export function bestBonus(option: TransferOption): { pct: number; ends: string | null } | null {
  let best: { pct: number; ends: string | null } | null = null
  for (const p of option.paths) {
    if (p.bonus_pct && (!best || p.bonus_pct > best.pct)) best = { pct: p.bonus_pct, ends: p.bonus_ends }
  }
  return best
}

/** Whole days from `now` until the end of `isoDate` (UTC); 0 on the last day. */
export function daysLeft(isoDate: string, now: number): number {
  const end = Date.parse(`${isoDate}T23:59:59Z`)
  return Math.max(0, Math.floor((end - now) / 86_400_000))
}

export type SeatTone = 'dim' | 'busy' | 'good' | 'bad'

/** What the STATUS column says for a live-seat state. */
export function seatText(seat: LiveSeatState, fmt: (n: number) => string): { text: string; tone: SeatTone } {
  switch (seat.status) {
    case 'not_checked':
      return { text: 'not checked', tone: 'dim' }
    case 'checking':
      return { text: 'checking', tone: 'busy' }
    case 'found': {
      const symbol = seat.taxes.currency === 'INR' ? '₹' : seat.taxes.currency === 'USD' ? '$' : `${seat.taxes.currency} `
      return { text: `${fmt(seat.miles)} +${symbol}${fmt(Math.round(seat.taxes.amount))}`, tone: 'good' }
    }
    case 'none_found':
      return { text: 'no seats', tone: 'bad' }
    case 'failed':
      return { text: 'check failed', tone: 'bad' }
  }
}

/** Short program name for the board, from the catalog when known. */
export function makeShortName(programs: Array<{ id: string; short_name: string }>) {
  const byId = new Map(programs.map((p) => [p.id, p.short_name]))
  return (programId: string, fallback: string) => byId.get(programId) ?? fallback
}
