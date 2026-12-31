import { monthName } from '@/lib/money/dates'
import { inFull } from '../words'

/** "9 to 14 October 2026", "28 October to 2 November 2026". */
export function span(from: string, to: string): string {
  if (from === to) return inFull(to)
  if (from.slice(0, 7) === to.slice(0, 7)) return `${Number(from.slice(8))} to ${inFull(to)}`
  return `${from.slice(0, 4) === to.slice(0, 4) ? `${Number(from.slice(8))} ${monthName(from)}` : inFull(from)} to ${inFull(to)}`
}

export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`
