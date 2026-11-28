// ============================================================
// Live seat availability for one airline program on one trip.
// Filled by the PointsMax browser extension (your own check) or the shared
// recent results (someone else's check). Until then it is "not_checked":
// nothing here is ever estimated.
// ============================================================

import type { CabinClass } from '@/lib/award-search/types'

export type SeatSource = 'you' | 'shared'

export type LiveSeatState =
  /** Nobody has checked this airline for this trip. */
  | { status: 'not_checked' }
  /** The extension is reading the airline's search right now. */
  | { status: 'checking' }
  /** Award seats seen on the airline's own site. */
  | {
      status: 'found'
      miles: number
      taxes: { amount: number; currency: string }
      seats: number
      cabin: CabinClass
      date: string
      checked_at: string
      source: SeatSource
    }
  /** The airline's site showed no award seats for this trip. */
  | { status: 'none_found'; checked_at: string; source: SeatSource }
  /** The airline's site could not be read (signed out, blocked, changed). */
  | { status: 'failed'; reason: string }

/** "just now", "4 min ago", "3 h ago", "2 days ago". */
export function seenAgo(checkedAt: string, now: number = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(checkedAt).getTime()) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours} h ago`
  return `${Math.round(hours / 24)} days ago`
}
