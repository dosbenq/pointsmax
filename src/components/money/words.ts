// The few ways the money pages write a day, a month, a share and a long amount.

import { formatNumber } from '@/lib/guide/calc/format'
import { monthName, monthShort } from '@/lib/money/dates'

/** Paise → "Rs 1,234", to the rupee. */
export const rupees = (paise: number): string => `${paise < 0 ? '−' : ''}Rs\u00a0${formatNumber(Math.abs(paise) / 100)}`

/** "30 November 2026". */
export const inFull = (day: string): string => `${Number(day.slice(8))} ${monthName(day)} ${day.slice(0, 4)}`
/** "9 to 14 October 2026", "28 October to 2 November 2026". */
export function span(from: string, to: string): string {
  if (from === to) return inFull(to)
  if (from.slice(0, 7) === to.slice(0, 7)) return `${Number(from.slice(8))} to ${inFull(to)}`
  return `${from.slice(0, 4) === to.slice(0, 4) ? `${Number(from.slice(8))} ${monthName(from)}` : inFull(from)} to ${inFull(to)}`
}

/** "Nov 2026". */
export const inShort = (day: string): string => `${monthShort(day)} ${day.slice(0, 4)}`
/** "November 2026". */
export const monthYear = (day: string): string => `${monthName(day)} ${day.slice(0, 4)}`

/** 0.1234 → "12.3%"; a fall keeps a true minus sign. */
export const percent = (share: number, digits = 1): string => {
  const n = Math.abs(share * 100).toFixed(digits)
  return `${share < 0 && Number(n) !== 0 ? '−' : ''}${n}%`
}

/** 0.1234 → "+12%", -0.02 → "−2%", nothing much → "0%". */
export const signed = (share: number, digits = 0): string => {
  const n = Math.abs(share * 100).toFixed(digits)
  return `${Number(n) === 0 ? '' : share < 0 ? '−' : '+'}${n}%`
}

/** Paise on an axis: "12 lakh", "1.5 crore", "40,000". */
export function axisAmount(paise: number): string {
  const rs = paise / 100
  const short = (n: number, word: string) => `${Number(n.toFixed(2))} ${word}`
  return Math.abs(rs) >= 1e7 ? short(rs / 1e7, 'crore') : Math.abs(rs) >= 1e5 ? short(rs / 1e5, 'lakh') : Math.round(rs).toLocaleString('en-IN')
}

/** Round steps for an axis from zero up to `most`. */
export function axisSteps(most: number, count = 4): number[] {
  if (most <= 0) return [0]
  const rough = most / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!
  return Array.from({ length: Math.ceil(most / step) + 1 }, (_, i) => i * step)
}
