// The figures every American calculator starts from.

import type { Filing } from '@/lib/money/us/rules'
import { MORTGAGE } from '@/lib/money/us/rules'

export const US_DEFAULTS = {
  /** The household's, before tax. */
  income: 85_000_00, filing: 'single' as Filing, later: 0.12, age: 32, until: 65, inflation: 0.03,
  fundMonthly: 500_00, fundStart: 0, fundYears: 20, fundRate: 0.07, fundStep: 0.03,
  pay: 85_000_00, share: 0.08, match: 0.5, upTo: 0.06, raise: 0.03, k401Start: 0, k401Roth: false,
  iraYearly: 7_500_00, iraStart: 0, iraRoth: true,
  hsaYearly: 4_500_00, hsaStart: 0, hsaYears: 20, family: false,
  c529Monthly: 300_00, c529Start: 0, c529Years: 18,
  saveStart: 10_000_00, saveMonthly: 200_00, saveYears: 5, saveRate: 0.04,
  sideMonthly: 300_00, sideYears: 25,
  loanAmount: 350_000_00, loanRate: MORTGAGE.thirty as number, loanYears: 30, loanExtra: 0, propertyTax: 0, insurance: 0,
  /** 0: the first age that lasts. */
  stopAt: 0,
  cost: 4_500_00, saved: 60_000_00, saves: 1_000_00, savesStep: 0.03, before: 0.07, after: 0.05, claim: 67, lasts: 95,
}
export type UsInputs = typeof US_DEFAULTS
export type SetUs = <K extends keyof UsInputs>(key: K) => (value: UsInputs[K]) => void
