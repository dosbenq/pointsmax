'use client'

// Which country's money app a page belongs to, and how amounts, days and
// kinds are written there. A page sets it once; everything under it asks.

import { createContext, useContext } from 'react'
import { dayName as indianDay, monthName } from '@/lib/money/dates'
import { useMoneyIn } from '@/lib/money/money-store'
import { categoryName, type CategoryId } from '@/lib/money/payees'
import { assetName, type AssetId } from '@/lib/money/portfolio'
import { REGIONS, type Region, type RegionId } from '@/lib/money/region'
import { rupees } from './amount'
import { said } from './plan/said'
import { axisAmount, inFull } from './words'

const Here = createContext<RegionId>('in')
export const RegionProvider = Here.Provider
export const useRegion = (): Region => REGIONS[useContext(Here)]
/** The visitor's own money, in the region of the page. */
export const useMoney = () => useMoneyIn(useContext(Here))

export interface Words {
  /** Before a typed figure: "Rs", "$". */
  sign: string
  /** How numbers are grouped. */
  locale: string
  /** Hundredths → "Rs 1,234" or "$1,234". */
  rupees(paise: number): string
  /** A long amount as people say it: "Rs 1.2 crore", "$1.2M". */
  said(paise: number): string
  /** On an axis, where room is short. */
  axisAmount(paise: number): string
  /** The same, read aloud. */
  axisSaid(paise: number): string
  /** "30 November 2026", "November 30, 2026". */
  inFull(day: string): string
  /** "14 November", "November 14". */
  dayMonth(day: string): string
  /** "Saturday 14 November", "Saturday, November 14". */
  dayName(day: string): string
  category(id: CategoryId): string
  asset(id: AssetId): string
}

const minus = (n: number): string => (n < 0 ? '−' : '')
const dayOf = (d: string): number => Number(d.slice(8))

/** Cents → "$1,234", or "$4.75" where cents still matter. */
export function dollars(cents: number): string {
  const n = Math.abs(cents)
  const exact = n < 100_00 && n % 100 !== 0
  return `${minus(cents)}$${(exact ? n / 100 : Math.round(n / 100)).toLocaleString('en-US', exact ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {})}`
}
function saidUs(cents: number): string {
  const n = Math.abs(cents) / 100
  return n < 999_500 ? dollars(cents) : `${minus(cents)}$${Number((n / 1e6).toFixed(2))}M`
}
function axisUs(cents: number): string {
  const n = Math.abs(cents) / 100
  return `${minus(cents)}$${n >= 1e6 ? `${Number((n / 1e6).toFixed(2))}M` : n >= 1e3 ? `${Number((n / 1e3).toFixed(1))}K` : Math.round(n)}`
}

const WORDS: Record<RegionId, Words> = {
  in: {
    sign: 'Rs',
    locale: 'en-IN',
    rupees,
    said,
    axisAmount,
    axisSaid: (n) => `Rs ${axisAmount(n)}`,
    inFull,
    dayMonth: (d) => `${dayOf(d)} ${monthName(d)}`,
    dayName: indianDay,
    category: (id) => categoryName(id),
    asset: (id) => assetName(id),
  },
  us: {
    sign: '$',
    locale: 'en-US',
    rupees: dollars,
    said: saidUs,
    axisAmount: axisUs,
    axisSaid: axisUs,
    inFull: (d) => `${monthName(d)} ${dayOf(d)}, ${d.slice(0, 4)}`,
    dayMonth: (d) => `${monthName(d)} ${dayOf(d)}`,
    dayName: (d) => `${indianDay(d).split(' ')[0]}, ${monthName(d)} ${dayOf(d)}`,
    category: (id) => categoryName(id, 'us'),
    asset: (id) => assetName(id, 'us'),
  },
}
export const useWords = (): Words => WORDS[useContext(Here)]
