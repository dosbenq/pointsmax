import { formatNumber } from '@/lib/guide/calc/format'
import { rupees } from '../amount'

const decimals = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

/** Paise as people say a long amount: "Rs 38.14 lakh", "Rs 1.2 crore"; under a lakh, to the rupee. */
export function said(paise: number): string {
  const rs = Math.round(Math.abs(paise) / 100)
  if (rs < 1_00_000) return rupees(paise)
  const sign = paise < 0 ? '−' : ''
  const [n, word] = rs >= 99_99_500 ? [rs / 1_00_00_000, 'crore'] : [rs / 1_00_000, 'lakh']
  return `${sign}Rs\u00a0${n >= 1000 ? formatNumber(n) : decimals.format(n)}\u00a0${word}`
}
