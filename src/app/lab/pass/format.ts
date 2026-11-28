import type { Cabin, TransferPath } from '../_kit/types'

export const CABINS: Array<{ value: Cabin; label: string; code: string }> = [
  { value: 'economy', label: 'Economy', code: 'Y' },
  { value: 'premium_economy', label: 'Premium economy', code: 'W' },
  { value: 'business', label: 'Business', code: 'J' },
  { value: 'first', label: 'First', code: 'F' },
]

export function cabinLabel(cabin: Cabin): string {
  return CABINS.find((c) => c.value === cabin)?.label ?? cabin
}

export function localeFor(region: 'us' | 'in'): string {
  return region === 'in' ? 'en-IN' : 'en-US'
}

export function formatNumber(n: number, region: 'us' | 'in'): string {
  return Math.round(n).toLocaleString(localeFor(region))
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

/** 250:200 → "5:4" */
export function ratioLabel(path: Pick<TransferPath, 'ratio_from' | 'ratio_to'>): string {
  const d = gcd(path.ratio_from, path.ratio_to) || 1
  return `${path.ratio_from / d}:${path.ratio_to / d}`
}

export function transferTimeLabel(path: Pick<TransferPath, 'is_instant' | 'transfer_time_max_hrs'>): string {
  if (path.is_instant) return 'Instant'
  if (!path.transfer_time_max_hrs) return 'Time varies'
  return path.transfer_time_max_hrs <= 48
    ? `Up to ${path.transfer_time_max_hrs}h`
    : `Up to ${Math.round(path.transfer_time_max_hrs / 24)} days`
}

/** "2027-01-27" → "27 JAN" (UTC, so the date never shifts with the viewer's zone). */
export function ticketDate(iso: string, region: 'us' | 'in'): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—'
  const d = new Date(`${iso}T00:00:00Z`)
  const day = d.toLocaleDateString(localeFor(region), { day: 'numeric', timeZone: 'UTC' })
  const month = d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase()
  return `${day} ${month}`
}

export function currencyAmount(amount: number, currency: string, region: 'us' | 'in'): string {
  try {
    return new Intl.NumberFormat(localeFor(region), { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
  } catch {
    return `${currency} ${amount}`
  }
}
