'use client'

// Amounts, written one way everywhere, and hidden everywhere at once.

import { createContext, useContext } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'

const Hidden = createContext(false)
export const HideAmounts = Hidden.Provider
export const useHidden = (): boolean => useContext(Hidden)

/** Paise → "Rs 1,234", to the rupee. */
export const rupees = (paise: number): string => `${paise < 0 ? '−' : ''}Rs\u00a0${formatNumber(Math.abs(paise) / 100)}`

/** An amount. `exact` keeps the paise when there are any. */
export function Amount({ paise, exact, plus }: { paise: number; exact?: boolean; plus?: boolean }) {
  const hidden = useHidden()
  if (hidden) return <span className="mo-hidden"><span aria-hidden>Rs&nbsp;•••</span><span className="pm-sr">Hidden amount</span></span>
  const rest = Math.abs(paise) % 100
  const text = exact && rest ? `${rupees(Math.sign(paise) * (Math.abs(paise) - rest))}.${String(rest).padStart(2, '0')}` : rupees(paise)
  return <span className="pm-num mo-amt">{plus && paise > 0 ? '+' : ''}{text}</span>
}
