'use client'

// Which country's money app a page belongs to, and how amounts, days and
// kinds are written there. A page sets it once; everything under it asks.

import { createContext, useContext, type ReactNode } from 'react'
import { dayName as indianDay, monthName, monthShort } from '@/lib/money/dates'
import { useMoneyIn } from '@/lib/money/money-store'
import { categoryName, type CategoryId } from '@/lib/money/payees'
import { assetName, type AssetId } from '@/lib/money/portfolio'
import { REGIONS, type Region, type RegionId } from '@/lib/money/region'
import { said } from './plan/said'
import { axisAmount, inFull, rupees, span } from './words'

const Here = createContext<RegionId>('in')
/** Sets the country for everything inside it. Without one, it is India. */
export function RegionProvider({ value, children }: { value: RegionId; children: ReactNode }) {
  return <Here.Provider value={value}>{children}</Here.Provider>
}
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
  /** The same with its currency: "Rs 1.2 lakh", "$1.2K". */
  axisSaid(paise: number): string
  /** The same, read aloud: "1.2 lakh rupees", "$1.2K". */
  spoken(paise: number): string
  /** To the last paisa or cent, when there is one. */
  exact(paise: number): string
  /** As typed into a field: "1,234", and nothing for nought. */
  field(paise: number): string
  /** "30 November 2026", "November 30, 2026". */
  inFull(day: string): string
  /** "14 November", "November 14". */
  dayMonth(day: string): string
  /** "14 Nov", "Nov 14". */
  dayShort(day: string): string
  /** "Saturday 14 November", "Saturday, November 14". */
  dayName(day: string): string
  /** "9 to 14 October 2026", "October 9 to 14, 2026". */
  span(from: string, to: string): string
  category(id: CategoryId): string
  asset(id: AssetId): string
}

const minus = (n: number): string => (n < 0 ? '−' : '')
const dayOf = (d: string): number => Number(d.slice(8))
const part = (n: number): string => String(Math.abs(n) % 100).padStart(2, '0')
const typed = (n: number, locale: string): string => (n ? (n / 100).toLocaleString(locale, { maximumFractionDigits: 0 }) : '')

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

const fullUs = (d: string): string => `${monthName(d)} ${dayOf(d)}, ${d.slice(0, 4)}`
function spanUs(from: string, to: string): string {
  if (from === to) return fullUs(to)
  if (from.slice(0, 7) === to.slice(0, 7)) return `${monthName(from)} ${dayOf(from)} to ${dayOf(to)}, ${to.slice(0, 4)}`
  return `${from.slice(0, 4) === to.slice(0, 4) ? `${monthName(from)} ${dayOf(from)}` : fullUs(from)} to ${fullUs(to)}`
}

const WORDS: Record<RegionId, Words> = {
  in: {
    sign: 'Rs',
    locale: 'en-IN',
    rupees,
    said,
    axisAmount,
    axisSaid: (n) => `Rs ${axisAmount(n)}`,
    spoken: (n) => `${axisAmount(n)} rupees`,
    exact: (n) => (n % 100 ? `${rupees(n - (n % 100))}.${part(n)}` : rupees(n)),
    field: (n) => typed(n, 'en-IN'),
    inFull,
    dayMonth: (d) => `${dayOf(d)} ${monthName(d)}`,
    dayShort: (d) => `${dayOf(d)} ${monthShort(d)}`,
    dayName: indianDay,
    span,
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
    spoken: axisUs,
    exact: (n) => (n % 100 ? `${minus(n)}$${Math.floor(Math.abs(n) / 100).toLocaleString('en-US')}.${part(n)}` : dollars(n)),
    field: (n) => typed(n, 'en-US'),
    inFull: fullUs,
    dayMonth: (d) => `${monthName(d)} ${dayOf(d)}`,
    dayShort: (d) => `${monthShort(d)} ${dayOf(d)}`,
    dayName: (d) => `${indianDay(d).split(' ')[0]}, ${monthName(d)} ${dayOf(d)}`,
    span: spanUs,
    category: (id) => categoryName(id, 'us'),
    asset: (id) => assetName(id, 'us'),
  },
}
export const useWords = (): Words => WORDS[useContext(Here)]
