// Numbers in prose come from the engine, never from the writer. Guide text
// holds tokens; fillProse() replaces them at build time:
//
//   {{miles:axis-atlas>air-canada-aeroplan}}        what the example balance becomes, within caps ("60,000")
//   {{miles:axis-atlas>air-canada-aeroplan@50000}}  ...for a stated number of points
//   {{points:axis-atlas>air-canada-aeroplan@60000}} the points a target of units takes ("30,000")
//   {{ratio:axis-atlas>air-canada-aeroplan}}        the rate ("1 : 2")
//   {{cap:axis-atlas>air-canada-aeroplan}}          the binding allowance ("30,000 EDGE Miles a year")
//   {{date:axis-atlas-2027-group-a}}                an announced change's date ("1 January 2027")
//   any of the above with "|after" before the closing braces: the rate after the route's announced change
//
// An unknown card, programme or change, or a token with no number (an
// unconfirmed route), throws: a guide can never print a wrong or missing figure.

import type { DataIndex } from './data'
import { allowanceText, formatDateLong, formatNumber, ratioText } from './format'
import { pointsNeeded } from './reverse'
import { allowancesFor, termsAt, transfer } from './transfer'

export const PROSE_TOKEN = /\{\{(miles|points|ratio|cap|date):([a-z0-9-]+)(?:>([a-z0-9-]+))?(?:@(\d+))?(\|after)?\}\}/g

export class ProseError extends Error {}

export function fillProse(index: DataIndex, text: string, examplePoints: number): string {
  return text.replace(PROSE_TOKEN, (token, kind: string, a: string, b: string | undefined, n: string | undefined, after: string | undefined) => {
    if (kind === 'date') {
      const route = index.data.routes.find((r) => r.change?.id === a)
      if (!route?.change) throw new ProseError(`${token}: no announced change "${a}"`)
      return formatDateLong(route.change.effective)
    }
    const card = index.card(a)
    const route = b ? index.route(a, b) : undefined
    if (!card || !route || !b) throw new ProseError(`${token}: no route from "${a}" to "${b}"`)
    const when = after ? route.change?.effective : 'today'
    if (!when) throw new ProseError(`${token}: the route has no announced change`)
    const terms = termsAt(index, route, when)
    if (!terms.ratio) throw new ProseError(`${token}: the route has no confirmed or reported rate`)
    if (kind === 'ratio') return ratioText(terms.ratio)
    if (kind === 'miles') return formatNumber(transfer(index, a, b, n ? Number(n) : examplePoints, when).miles)
    if (kind === 'points') {
      const need = pointsNeeded(index, a, b, Number(n ?? 0), when)
      return formatNumber(need.pointsNeeded)
    }
    const allowance = allowancesFor(route, a, terms.caps)[0]
    if (!allowance) throw new ProseError(`${token}: the route states no yearly or monthly cap`)
    return allowanceText(allowance, card.pointsName)
  })
}

/** True when text has a digit outside tokens (prose must take numbers from tokens). */
export function hasLooseDigits(text: string): boolean {
  return /\d/.test(text.replace(/\{\{[^}]*\}\}/g, ''))
}
