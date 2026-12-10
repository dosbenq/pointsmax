'use client'

import { TransitionLink } from '@/components/ui/view-transitions'
import type { ClientCard } from '@/lib/guide/calc'
import { bankShortName } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { IconArrowLeft, IconArrowRight, IconArrowUpRight, IconClose, IconRemove } from '@/components/guide/art/icons/Icon'

/**
 * The card in hand: its name and reach, with what can be done to it. Sits
 * under the wallet while a card is picked up; every action here also has a
 * key on the card itself (F flips, arrows move, Delete removes).
 */
export function InHand({ card, index, count, reach, flipped, onFlip, onMove, onRemove, onPutDown }: {
  card: ClientCard
  index: number
  count: number
  /** Programmes this card reaches on its own. */
  reach: number
  flipped: boolean
  onFlip: () => void
  onMove?: (to: number) => void
  onRemove?: () => void
  onPutDown: () => void
}) {
  const bank = bankShortName(data.bank(card.bank)?.name ?? card.bank)
  return (
    <div className="wl-inhand" role="group" aria-label={`In hand: ${card.name}`}>
      <div className="min-w-0">
        <p className="pm-label text-fg-muted">In hand</p>
        <p className="mt-1 truncate font-display text-[1.25rem] leading-tight text-fg">{card.name}</p>
        <p className="mt-0.5 text-[0.8125rem] text-fg-soft">{bank} · reaches {formatNumber(reach)} of {formatNumber(data.programmes.length)} programmes on its own</p>
      </div>
      <div className="wl-inhand__actions">
        <button type="button" className="wl-tool" onClick={onFlip} aria-pressed={flipped}>
          <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9a8 8 0 0 1 14-3l2 2" /><path d="M20 4v4h-4" /><path d="M20 15a8 8 0 0 1-14 3l-2-2" /><path d="M4 20v-4h4" /></svg>
          <span>{flipped ? 'Show front' : 'Flip'}</span>
        </button>
        {onMove && count > 1 ? (
          <>
            <button type="button" className="wl-tool" onClick={() => onMove(index - 1)} disabled={index === 0} aria-label="Move one pocket earlier"><IconArrowLeft size={18} /><span>Earlier</span></button>
            <button type="button" className="wl-tool" onClick={() => onMove(index + 1)} disabled={index === count - 1} aria-label="Move one pocket later"><IconArrowRight size={18} /><span>Later</span></button>
          </>
        ) : null}
        <TransitionLink href={`/cards/${card.slug}`} className="wl-tool"><IconArrowUpRight size={18} /><span>Card page</span></TransitionLink>
        {onRemove ? <button type="button" className="wl-tool wl-tool--danger" onClick={onRemove}><IconRemove size={18} /><span>Remove</span></button> : null}
        <button type="button" className="wl-tool wl-tool--quiet wl-tool--putdown" onClick={onPutDown} aria-label="Put the card down"><IconClose size={18} /><span>Put down</span></button>
      </div>
    </div>
  )
}
