// The age savings can take over from a salary: built up until work stops, then
// paying for each month until a chosen age. Pure; paise. Worked out in the
// prices of each year and given back in today's money. Not a forecast: the
// growth is the visitor's own guess and real years do not come out even.

import { GAINS } from './rules'

export interface RetireInput {
  age: number
  /** The age the money has to last to. */
  until: number
  /** Saved and invested already. */
  start: number
  /** Put in each month until work stops, and how much more each year. */
  monthly: number
  step: number
  /** Growth a year while working, and after. */
  before: number
  after: number
  /** What a month costs, at today's prices. */
  cost: number
  /** What comes in anyway from 60, at today's prices: a pension, rent. */
  other: number
  inflation: number
  /** The age `other` starts, when it is not 60. */
  otherFrom?: number
  /** The share of whatever is taken out that goes in tax. Left out: gains are taxed as Indian share funds are. */
  takeTax?: number
}

export interface RetireYear {
  /** The age this year ends at. */
  age: number
  /** What is there at the end of it, in today's money. */
  worth: number
  working: boolean
  /** Money ran out in this year or before it. */
  out: boolean
}

export interface RetirePlan {
  stop: number
  years: RetireYear[]
  /** In today's money, on the day work stops. */
  saved: number
  /** The age the money runs out; null when it lasts. */
  runsOut: number | null
  /** In today's money, at the end. */
  left: number
}

/** When the other income starts. */
export const OTHER_FROM = 60
const TAX = GAINS.long * (1 + GAINS.cess)

/** Working until `stop`, then living on it. Sales are taxed as if all of it were in share funds. */
export function retirePlan(i: RetireInput, stop: number): RetirePlan {
  const [grow, rest] = [i.before, i.after].map((g) => (1 + g) ** (1 / 12) - 1)
  const years: RetireYear[] = []
  let worth = i.start
  let cost = i.start
  let saved = i.start
  let runsOut: number | null = null
  for (let age = i.age; age < i.until; age++) {
    const y = age - i.age
    // Prices climb through the year, so a usual month in it is half a year on.
    const prices = (1 + i.inflation) ** (y + 0.5)
    const working = age < stop
    if (working) {
      const pay = i.monthly * (1 + i.step) ** y
      for (let m = 0; m < 12; m++) worth = (worth + pay) * (1 + grow)
      cost += pay * 12
    } else if (runsOut === null) {
      const need = Math.max(0, i.cost - (age >= (i.otherFrom ?? OTHER_FROM) ? i.other : 0)) * 12 * prices
      // What has to be sold for `need` to be left after the tax on its gain.
      const gain = worth > 0 ? Math.max(0, 1 - cost / worth) : 0
      const sell = i.takeTax !== undefined ? need / (1 - i.takeTax) : need * gain <= GAINS.longFree ? need : (need - GAINS.longFree * TAX) / (1 - gain * TAX)
      if (worth > 0) cost *= Math.max(0, 1 - sell / worth)
      for (let m = 0; m < 12 && runsOut === null; m++) {
        worth -= sell / 12
        if (worth < -1) {
          worth = 0
          runsOut = age
        } else worth *= 1 + rest
      }
    }
    const today = Math.round(worth / (1 + i.inflation) ** (y + 1))
    if (age + 1 === stop) saved = today
    years.push({ age: age + 1, worth: today, working, out: runsOut !== null })
  }
  return { stop, years, saved: Math.round(saved), runsOut, left: years.at(-1)?.worth ?? Math.round(worth) }
}

/** The first age work can stop and the money still last; null when no age before `until` does. */
export function earliestStop(i: RetireInput): number | null {
  for (let stop = i.age; stop < i.until; stop++) if (retirePlan(i, stop).runsOut === null) return stop
  return null
}
