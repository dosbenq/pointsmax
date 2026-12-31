// The rates, limits and tax rules the calculators run on, each with where it
// comes from. One place to change when a quarter or a budget changes them.
// Amounts are paise, rates are yearly shares (0.071 is 7.1%).

import { MONEY_SOURCES, type MoneySource } from '@/config/money-sources'

export const RULES_CHECKED = '2026-12-31'

const lakh = 1_00_000_00

export interface Rule {
  id: string
  name: string
  value: string
  since: string
  source: MoneySource
}

export const PPF = { rate: 0.071, least: 500_00, most: 1.5 * lakh, years: 15, block: 5 } as const
export const SSY = { rate: 0.082, least: 250_00, most: 1.5 * lakh, paysFor: 15, years: 21 } as const
export const EPF = {
  rate: 0.0825,
  employee: 0.12,
  employer: 0.12,
  /** Part of the employer's share goes to the pension scheme, on pay up to the ceiling. */
  pension: 0.0833,
  ceiling: 25_000_00,
  /** Interest on your own payments above this in a year is taxed. */
  taxedAbove: 2.5 * lakh,
} as const
export const NPS = {
  /** Up to this, all of it can be taken at once. */
  allUpTo: 8 * lakh,
  /** Above it, at least this share buys a pension. */
  pensionLeast: 0.2,
  /** The share of the whole that comes out free of tax. */
  taxFree: 0.6,
  exitAge: 60,
  lastAge: 85,
} as const
/** A home you live in, under the old tax rules only. */
export const HOME_LOAN = { interestOff: 2 * lakh } as const
/** Shares and share funds. */
export const GAINS = { long: 0.125, longFree: 1.25 * lakh, short: 0.2, cess: 0.04 } as const

export const RULES: Rule[] = [
  { id: 'ppf', name: 'PPF', value: '7.1% a year. Rs 500 to Rs 1.5 lakh a year. It comes free 15 years after the March that follows the day it was opened, then 5 years at a time.', since: 'Set until 31 March 2027', source: MONEY_SOURCES.smallSavings },
  { id: 'ssy', name: 'Sukanya Samriddhi', value: '8.2% a year. Paid for 15 years, comes back after 21.', since: 'Set until 31 March 2027', source: MONEY_SOURCES.smallSavings },
  { id: 'epf', name: 'EPF', value: '8.25% a year. The pension scheme takes 8.33% of pay up to Rs 25,000 from your employer’s 12%.', since: 'Rate for 2025-26; the Rs 25,000 ceiling since 17 September 2026', source: MONEY_SOURCES.epf },
  { id: 'nps', name: 'NPS', value: 'Up to 80% can be taken at the end and at least 20% buys a pension. All of it can be taken if it is Rs 8 lakh or less.', since: 'December 2025, outside government jobs', source: MONEY_SOURCES.npsExit },
  { id: 'nps-tax', name: 'Tax on NPS', value: '60% of the whole comes out free of tax. Anything more taken at once is taxed as income, and so is the pension.', since: 'Not raised when the 80% rule came in', source: MONEY_SOURCES.npsTax },
  { id: 'fund', name: 'Share funds', value: '12.5% on gains above Rs 1.25 lakh a year after 12 months, 20% before that, and 4% cess on the tax.', since: 'Unchanged for 2026-27', source: MONEY_SOURCES.gains },
  { id: 'loan', name: 'Home loan rates', value: 'SBI starts at 8% and HDFC Bank at 8.6%, for the borrowers they like best.', since: 'December 2026, after the Reserve Bank’s rate went up to 6%', source: MONEY_SOURCES.loanRates },
  { id: 'loan-early', name: 'Paying a loan early', value: 'No charge on a floating rate loan to a person. A loan at a fixed rate is not covered.', since: 'Loans given or renewed from 1 January 2026', source: MONEY_SOURCES.loanEarly },
  { id: 'loan-tax', name: 'Tax on a home loan', value: 'Under the old tax rules, up to Rs 2 lakh of interest a year comes off your income for a home you live in. Under the new rules, none does.', since: 'Unchanged for 2026-27', source: MONEY_SOURCES.loanTax },
  { id: 'card', name: 'NPS by credit card', value: 'Tier I only, and it costs about 0.9% of what you pay in.', since: '2026', source: MONEY_SOURCES.npsByCard },
]
