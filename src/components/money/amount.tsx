'use client'

// Amounts, written one way everywhere, and hidden everywhere at once.

import { createContext, useContext } from 'react'
import { useWords } from './region'

const Hidden = createContext(false)
export const HideAmounts = Hidden.Provider
export const useHidden = (): boolean => useContext(Hidden)

/** An amount. `exact` keeps the paise or cents when there are any. */
export function Amount({ paise, exact, plus }: { paise: number; exact?: boolean; plus?: boolean }) {
  const hidden = useHidden()
  const write = useWords()
  if (hidden) return <span className="mo-hidden"><span aria-hidden>{write.sign}&nbsp;•••</span><span className="pm-sr">Hidden amount</span></span>
  return <span className="pm-num mo-amt">{plus && paise > 0 ? '+' : ''}{exact ? write.exact(paise) : write.rupees(paise)}</span>
}
