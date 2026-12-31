// The figures every calculator starts from, and the words they share.

import type { OwnFigures } from '@/lib/money/plan/own-figures'
import { percent } from '../words'

export const DEFAULTS = {
  fundMonthly: 10_000_00, fundStart: 0, fundYears: 15, fundRate: 0.1, fundStep: 0.05, target: 0,
  ppfYearly: 1_50_000_00, ppfStart: 0, ppfYears: 15, ppfHave: false, ppfOpened: 0, ppfMore: 0,
  ssyStart: 0, ssyHave: false, ssyOpened: 0,
  npsMonthly: 5_000_00, npsStart: 0, age: 30, until: 60, npsRate: 0.09, npsStep: 0.05, npsPension: 0.4, pensionRate: 0.06,
  basic: 50_000_00, epfStart: 0, epfRaise: 0.08, epfYears: 20,
  fdStart: 1_00_000_00, fdMonthly: 0, fdYears: 5, fdRate: 0.065,
  slab: 0.3, inflation: 0.05,
  sideMonthly: 10_000_00, sideYears: 15,
  loanAmount: 50_00_000_00, loanRate: 0.086, loanYears: 20, loanExtra: 0, oldTax: false,
  /** 0: the first age that lasts. */
  stopAt: 0,
  cost: 60_000_00, saved: 5_00_000_00, saves: 25_000_00, savesStep: 0.05, before: 0.1, after: 0.07, other: 0, lasts: 90,
}
export type Inputs = typeof DEFAULTS
export type SetInput = <K extends keyof Inputs>(key: K) => (value: Inputs[K]) => void

/** What the two questions with a page of their own need from the calculators around them. */
export interface AskProps {
  v: Inputs
  set: SetInput
  own: OwnFigures | null
  example: boolean
  today: string
  /** Where the figures came from, and the way back to blank ones. */
  filled: React.ReactNode
}

/** "10%", "6.5%": no decimal where there is none to say. */
export const rate = (share: number): string => percent(share).replace('.0%', '%')
export const years = (n: number): string => `${n} ${n === 1 ? 'year' : 'years'}`
/** 155 → "12 years 11 months". */
export const spell = (months: number): string => {
  const [y, m] = [Math.floor(months / 12), months % 12]
  return [y ? years(y) : '', m ? `${m} ${m === 1 ? 'month' : 'months'}` : ''].filter(Boolean).join(' ') || 'no time'
}
