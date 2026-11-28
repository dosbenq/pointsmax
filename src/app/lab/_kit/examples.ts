// EXAMPLE VALUES FOR THE DESIGN PREVIEW ONLY.
// The real product never shows these: seats come from the extension or
// shared results, and bonuses only from verified rows in the database.
// Every design must label them as examples wherever they appear.
import type { LiveSeatState } from '@/lib/live-seats'

export const EXAMPLE_LABEL = 'Example values: design preview only'

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString()

/** Live-seat slot states to show on the first result card. */
export function exampleSeatStates(date: string): Record<string, LiveSeatState> {
  return {
    not_checked: { status: 'not_checked' },
    checking: { status: 'checking' },
    found_you: { status: 'found', miles: 57_500, taxes: { amount: 210, currency: 'USD' }, seats: 2, cabin: 'business', date, checked_at: minutesAgo(1), source: 'you' },
    found_shared: { status: 'found', miles: 57_500, taxes: { amount: 210, currency: 'USD' }, seats: 2, cabin: 'business', date, checked_at: minutesAgo(20), source: 'shared' },
    none_found: { status: 'none_found', checked_at: minutesAgo(5), source: 'you' },
    failed: { status: 'failed', reason: 'Sign in to the airline site, then try again' },
  }
}

/** A transfer bonus to show the bonus styling when no verified bonus is running. */
export const EXAMPLE_BONUS = { bonus_pct: 30, days_left: 9 }
