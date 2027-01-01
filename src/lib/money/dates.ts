// The ways Indian statements write a date, read into an ISO day.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function iso(y: number, m: number, d: number): string | null {
  const year = y < 100 ? 2000 + y : y
  if (m < 1 || m > 12 || d < 1 || d > 31 || year < 1990 || year > 2100) return null
  const day = new Date(Date.UTC(year, m - 1, d))
  if (day.getUTCDate() !== d) return null
  return day.toISOString().slice(0, 10)
}

const NUMERIC = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/
const NAMED = /^(\d{1,2})[\s/-]*([A-Za-z]{3})[a-z]*[\s/,'’-]*(\d{4}|\d{2})?(?!\d)/

/** A date at the start of a text: "01/11/26", "1 Nov 2026", "01-NOV-26". Without a year ("1 Nov"), `year` fills it in. */
export function parseDate(text: string, year?: number): string | null {
  const t = text.trim()
  const n = t.match(NUMERIC)
  if (n) return iso(Number(n[3]), Number(n[2]), Number(n[1]))
  const m = t.match(NAMED)
  if (!m) return null
  const month = MONTHS.indexOf(m[2].toLowerCase()) + 1
  if (!month) return null
  if (m[3]) return iso(Number(m[3]), month, Number(m[1]))
  return year ? iso(year, month, Number(m[1])) : null
}

const ANY = /\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d{2})(?!\d)|\d{1,2}(?:st|nd|rd|th)?[\s-]*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,'’-]*(?:\d{4}|\d{2})(?!\d)/gi

/** Every date in a text, in order. */
export function datesIn(text: string): string[] {
  return [...text.matchAll(ANY)].map((m) => parseDate(m[0].replace(/(\d)(st|nd|rd|th)/i, '$1'))).filter((d): d is string => d !== null)
}

const DAY = 86_400_000

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)
}

/** Today where the visitor is, not in London. */
export function todayHere(now = new Date()): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

/** 0 Monday to 6 Sunday. */
export function weekday(day: string): number {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
}

export const monthOf = (day: string): string => day.slice(0, 7)

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)
}

const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthName = (month: string): string => LONG[Number(month.slice(5, 7)) - 1]
export const monthShort = (month: string): string => monthName(month).slice(0, 3)
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
/** "Saturday 14 November". */
export const dayName = (day: string): string => `${WEEKDAYS[weekday(day)]} ${Number(day.slice(8))} ${monthName(day)}`
