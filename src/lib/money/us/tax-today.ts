// The federal tax that selling everything today would bring. Pure; cents.

import { addDays } from '../dates'
import type { Portfolio } from '../portfolio'
import type { Lifetime } from '../trades'
import { isSheltered } from './files'
import { gainsTaxUs, type Filing } from './rules'

export interface UsTaxToday {
  /** Gains on what was held over a year, and a year or less. */
  long: number
  short: number
  tax: number
  /** Gains where only the broker's total is known, with no days: counted as held over a year. */
  undated: number
  /** Gold and silver funds, which can be taxed at up to 28%: named, not worked out. */
  metals: number
  /** Worth of what is in an IRA or 401(k), where a sale brings no tax. */
  sheltered: number
  soon: { gain: number; on: string } | null
}

const yearAfter = (day: string): string => (day.slice(5) === '02-29' ? `${Number(day.slice(0, 4)) + 1}-02-28` : `${Number(day.slice(0, 4)) + 1}${day.slice(4)}`)

export function usTaxToday(p: Portfolio, l: Lifetime, today: string, income: number, filing: Filing): UsTaxToday {
  const out = { long: 0, short: 0, undated: 0, metals: 0, sheltered: 0 }
  let [longDone, shortDone, soonGain] = [0, 0, 0]
  let soonOn: string | null = null
  for (const x of p.positions) {
    if (isSheltered(x.key)) {
      out.sheltered += x.value
      continue
    }
    const k = l.known.get(x.key)
    if (!k) continue
    if (x.asset === 'gold') {
      out.metals += k.value - k.cost
      continue
    }
    if (k.undated) out.undated += k.value - k.cost
    const each = k.value / x.units
    for (const lot of k.lots) {
      const gain = Math.round(each * lot.units - lot.cost)
      // Long-term begins the day after a whole year.
      const longFrom = addDays(yearAfter(lot.date), 1)
      if (today >= longFrom) out.long += gain
      else {
        out.short += gain
        if (gain > 0 && longFrom <= addDays(today, 60)) {
          soonGain += gain
          if (!soonOn || longFrom < soonOn) soonOn = longFrom
        }
      }
    }
    for (const s of k.sales) if (s.sold.slice(0, 4) === today.slice(0, 4)) {
      if (s.sold > yearAfter(s.bought)) longDone += s.gain
      else shortDone += s.gain
    }
  }
  const tax = (long: number, short: number) => gainsTaxUs(long, short, income, filing)
  return { ...out, tax: tax(out.long + out.undated + longDone, out.short + shortDone) - tax(longDone, shortDone), soon: soonOn ? { gain: soonGain, on: soonOn } : null }
}
