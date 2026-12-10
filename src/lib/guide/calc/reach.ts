// How many programmes a card reaches on a date, counted honestly after an
// announced change: a partner the bank's notice does not clearly cover is
// still reached (the route exists); it only has no stated rate yet. Never
// present such routes as lost reach.

import type { DataIndex } from './data'
import { termsAt } from './transfer'
import type { TransferResult, When } from './types'
import { formatNumber } from './format'

export interface ReachCount {
  /** Programmes the card reaches with a confirmed or reported route (unchanged by a notice). */
  programmes: number
  /** Of those, the ones with a number on this date. */
  numbered: number
  /** Of those, the ones an announced change leaves without a stated rate on this date. */
  unstated: number
  /** The programmes without a stated rate, by slug. */
  unstatedProgrammes: string[]
}

export function reachCount(index: DataIndex, card: string, when: When = 'today'): ReachCount {
  const routes = index.routesForCard(card).filter((r) => r.tier !== 'unconfirmed' && r.ratio !== null)
  const programmes = new Set<string>()
  const numbered = new Set<string>()
  const unstated = new Set<string>()
  for (const r of routes) {
    programmes.add(r.programme)
    const t = termsAt(index, r, when)
    if (t.status === 'ok') numbered.add(r.programme)
    else if (t.status === 'unclear') unstated.add(r.programme)
  }
  for (const p of numbered) unstated.delete(p)
  return { programmes: programmes.size, numbered: numbered.size, unstated: unstated.size, unstatedProgrammes: [...unstated] }
}

/**
 * Which destination leads a summary (the home hero, a card page's headline
 * figure). The most units is not enough on its own: a regional airline at a
 * generous rate would lead the site. So the lead is the airline in one of the
 * three alliances that receives the most; failing that, any airline; failing
 * that, a hotel. At equal units a confirmed rate leads a reported one, never
 * the other way round; then the programme name, so the choice is stable.
 * Only results with units that arrive take part.
 */
export type HeadlineRole = 'alliance-airline' | 'airline' | 'hotel'

export function headlineRank(index: DataIndex, results: TransferResult[]): { result: TransferResult; role: HeadlineRole } | null {
  const tier = (r: TransferResult) => (r.tier === 'confirmed' ? 0 : 1)
  const roleOf = (r: TransferResult): HeadlineRole | null => {
    const p = index.programme(r.programme)
    if (!p) return null
    if (p.kind === 'hotel') return 'hotel'
    return p.alliance === 'Star Alliance' || p.alliance === 'oneworld' || p.alliance === 'SkyTeam' ? 'alliance-airline' : 'airline'
  }
  const order: HeadlineRole[] = ['alliance-airline', 'airline', 'hotel']
  const moving = results.filter((r) => r.status === 'ok' && r.miles > 0)
  for (const role of order) {
    const pool = moving.filter((r) => roleOf(r) === role)
    if (!pool.length) continue
    pool.sort((a, b) => b.miles - a.miles || tier(a) - tier(b) || (index.programme(a.programme)?.name ?? '').localeCompare(index.programme(b.programme)?.name ?? ''))
    return { result: pool[0], role }
  }
  return null
}

/** The label above a headline figure, saying what it is the most of. */
export const HEADLINE_LABEL: Record<HeadlineRole, string> = {
  'alliance-airline': 'The most in one alliance airline',
  airline: 'The most in one airline',
  hotel: 'The most in one hotel programme',
}

/** "27 programmes", or after a change "27 programmes, 10 with rates not yet stated". */
export function reachPhrase(r: Pick<ReachCount, 'programmes' | 'unstated'>, noun = 'programmes'): string {
  const base = `${formatNumber(r.programmes)} ${r.programmes === 1 ? noun.replace(/s$/, '') : noun}`
  return r.unstated > 0 ? `${base}, ${formatNumber(r.unstated)} with ${r.unstated === 1 ? 'a rate' : 'rates'} not yet stated` : base
}

/** The short tail alone, for a second line under a big number: "10 with rates not yet stated", or null. */
export function unstatedNote(r: Pick<ReachCount, 'unstated'>): string | null {
  return r.unstated > 0 ? `${formatNumber(r.unstated)} with ${r.unstated === 1 ? 'a rate' : 'rates'} not yet stated` : null
}
