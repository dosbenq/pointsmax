import type { Cabin, TransferPath } from '../_kit/types'

export type Region = 'us' | 'in'

export const CABINS: Array<{ value: Cabin; label: string; short: string }> = [
  { value: 'economy', label: 'Economy', short: 'Economy' },
  { value: 'premium_economy', label: 'Premium economy', short: 'Premium' },
  { value: 'business', label: 'Business', short: 'Business' },
  { value: 'first', label: 'First', short: 'First' },
]

export function localeFor(region: Region): string {
  return region === 'in' ? 'en-IN' : 'en-US'
}

export function formatNumber(n: number, region: Region): string {
  return Math.round(n).toLocaleString(localeFor(region))
}

/** 120000 -> "120K", 1250000 -> "1.25M" (for tight labels only). */
export function compactNumber(n: number, region: Region): string {
  return new Intl.NumberFormat(localeFor(region), { notation: 'compact', maximumFractionDigits: n >= 1_000_000 ? 2 : 1 }).format(n)
}

export function formatMoney(amount: number, currency: string, region: Region): string {
  return new Intl.NumberFormat(localeFor(region), { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

/** 250:200 -> "5:4" */
export function ratioLabel(path: Pick<TransferPath, 'ratio_from' | 'ratio_to'>): string {
  const d = gcd(path.ratio_from, path.ratio_to) || 1
  return `${path.ratio_from / d}:${path.ratio_to / d}`
}

export function transferTimeLabel(path: Pick<TransferPath, 'is_instant' | 'transfer_time_max_hrs'>): string {
  if (path.is_instant) return 'Instant'
  if (!path.transfer_time_max_hrs) return 'Time varies'
  return path.transfer_time_max_hrs <= 48
    ? `Up to ${path.transfer_time_max_hrs} h`
    : `Up to ${Math.round(path.transfer_time_max_hrs / 24)} days`
}

export function shortDate(iso: string, region: Region): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(localeFor(region), { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

/** Readable text colour on a solid background colour. */
export function inkOn(hex: string | null): '#0b0b10' | '#ffffff' {
  if (!hex || !/^#?[0-9a-f]{6}$/i.test(hex)) return '#ffffff'
  const value = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255)
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return luminance > 0.45 ? '#0b0b10' : '#ffffff'
}

/** A safe CSS colour from a catalog colour (falls back to a neutral). */
export function programColor(hex: string | null | undefined): string {
  return hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#6b7280'
}
