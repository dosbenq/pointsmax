// Words for the card review: formatting of engine results and card facts.
// A plain module (no 'use client'), so server components and islands share it.
// It computes nothing: every figure comes from src/lib/guide/calc.
import type { CardEligibility, EarnRate, FeeAmount } from '@/lib/guide/calc'
import { formatLakh, formatNumber } from '@/lib/guide/calc/format'
import { oneDecimal, perHundredText } from '@/lib/guide/calc/review'

export const NOT_STATED = 'Not stated by the bank'
export const NO_CRITERIA = 'The bank does not publish criteria for this card.'

/** "Rs 12,500", "Rs 10 lakh". */
export function rupees(n: number): string {
  return n >= 1_00_000 ? `Rs ${formatLakh(n)}` : `Rs ${formatNumber(n)}`
}

/** "Rs 12,500 + GST", "None". */
export function feeText(f: FeeAmount | null): string {
  if (!f) return NOT_STATED
  if (f.amount === 0) return 'None'
  return `${rupees(f.amount)}${f.plusGst ? ' + GST' : ''}`
}

/** The bank's own rate: "5 per Rs 150", "up to 50 per Rs 150", "5% back". Null when no rate is stated. */
export function rateText(r: EarnRate): string | null {
  const up = r.upTo ? 'up to ' : ''
  if (r.points !== null && r.perRupees !== null) return `${up}${formatNumber(r.points)} per Rs ${formatNumber(r.perRupees)}`
  if (r.percentBack !== null) return `${up}${oneDecimal(r.percentBack)}% back`
  return null
}

/** "3.3 per Rs 100". */
export function per100Text(n: number): string {
  return `${perHundredText(n)} per Rs 100`
}

/** "21 to 60 (65 if self-employed)", "18 or over". */
export function ageText(age: CardEligibility['age']): string | null {
  if (!age || (age.min === null && age.max === null)) return null
  if (age.max === null) return `${age.min} or over`
  const self = age.maxSelfEmployed !== null && age.maxSelfEmployed !== age.max ? ` (${age.maxSelfEmployed} if self-employed)` : ''
  return `${age.min ?? 18} to ${age.max}${self}`
}

/** One line per income rule the bank states. */
export function incomeLines(income: CardEligibility['income']): { who: string; text: string }[] {
  if (!income) return []
  const out: { who: string; text: string }[] = []
  if (income.salariedMonthly !== null) out.push({ who: 'Salaried', text: `${rupees(income.salariedMonthly)} a month, net` })
  else if (income.salariedAnnual !== null) out.push({ who: 'Salaried', text: `${rupees(income.salariedAnnual)} a year, net` })
  if (income.selfEmployedItr !== null) out.push({ who: 'Self-employed', text: `${rupees(income.selfEmployedItr)} a year (income tax return)` })
  else if (income.selfEmployedNet !== null) out.push({ who: 'Self-employed', text: `${rupees(income.selfEmployedNet)} a year, net` })
  return out
}
