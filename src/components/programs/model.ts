// Plain words about a wallet in one programme, for the price tables. They
// describe engine results (walletIn(), transfer contributions); they compute
// nothing themselves.
import type { DataIndex, ProgrammeReach } from '@/lib/guide/calc'
import { formatNumber, ratioText } from '@/lib/guide/calc/format'

export interface WalletLine {
  /** What the reader's wallet gets here, or null when it does not reach this programme. */
  text: string | null
  /** The miles the price marks compare against. */
  miles: number | null
}

/**
 * "Your HDFC Infinia (1,00,000 Reward Points at 1 : 1) and Axis Atlas (30,000 EDGE Miles at 1 : 2)
 * make 1,60,000 miles here." Cards that send nothing are left out; past two cards the rest are counted.
 */
export function walletLine(index: DataIndex, reach: ProgrammeReach | null, unit: string): WalletLine {
  if (!reach) return { text: null, miles: null }
  if (reach.miles == null) {
    const best = reach.best ? index.card(reach.best.card) : null
    if (!best || !reach.best?.ratio) return { text: null, miles: null }
    return { text: `Your ${best.shortName} reaches this programme at ${ratioText(reach.best.ratio)}. Add its points in your wallet to see which prices they pay for.`, miles: null }
  }
  const sending = reach.contributions.filter((c) => c.miles > 0)
  if (!sending.length) return { text: 'The points in your wallet cannot move here at the moment: a limit or a minimum holds them back.', miles: 0 }
  const parts = sending.slice(0, 2).map((c) => {
    const card = index.card(c.card)!
    const ratio = c.result.ratio ? ` at ${ratioText(c.result.ratio)}` : ''
    return `${card.shortName} (${formatNumber(c.points)} ${card.pointsName}${ratio})`
  })
  const more = sending.length > 2 ? ` and ${sending.length - 2} more ${sending.length - 2 === 1 ? 'card' : 'cards'}` : ''
  const who = parts.length === 2 && !more ? `${parts[0]} and ${parts[1]}` : `${parts.join(', ')}${more}`
  return { text: `Your ${who} ${sending.length === 1 ? 'makes' : 'make'} ${formatNumber(reach.miles)} ${unit} here. Prices they pay for are ticked.`, miles: reach.miles }
}
