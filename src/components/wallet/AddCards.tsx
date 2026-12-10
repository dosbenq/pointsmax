'use client'

import { programmesText } from './model'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { WALLET_MAX_CARDS } from '@/components/guide/art/wallet/geometry'
import { CardPicker } from '@/components/ui/CardPicker'
import { Sheet } from '@/components/ui/Sheet'

/**
 * Every card we track, grouped by bank, searchable, in a sheet (a bottom
 * sheet on a phone, within reach of a thumb). Tap to put a card in the
 * wallet, tap again to take it out; the wallet behind updates at once.
 */
export function AddCards({ open, onClose, selected, reach, onToggle, firstRun }: {
  open: boolean
  onClose: () => void
  selected: string[]
  reach: Map<string, number>
  onToggle: (slug: string) => void
  /** The reader has no wallet yet: say what happens. */
  firstRun: boolean
}) {
  const n = selected.length
  return (
    <Sheet open={open} onClose={onClose} title={firstRun ? 'Which cards do you hold?' : 'Cards in your wallet'}>
      <p className="mb-4 text-[0.875rem] text-fg-soft">
        {firstRun
          ? 'Tap each card you hold. Your wallet keeps them in this browser; nothing is sent anywhere.'
          : `Tap a card to add it or take it out. ${formatNumber(n)} of ${formatNumber(WALLET_MAX_CARDS)} pockets used.`}
      </p>
      <CardPicker
        cards={data.cards}
        banks={data.banks}
        selected={selected}
        onPick={onToggle}
        autoFocus={false}
        meta={(c) => `${programmesText(reach.get(c.slug) ?? 0)}${c.availability === 'closed' ? ' · closed to new applicants' : ''}`}
      />
      <div className="wl-sheet-done">
        <p className="text-[0.875rem] text-fg-soft" aria-live="polite">{n === 0 ? 'No cards yet' : `${formatNumber(n)} ${n === 1 ? 'card' : 'cards'} in your wallet`}</p>
        <button type="button" className="wl-btn wl-btn--solid" onClick={onClose}>Done</button>
      </div>
    </Sheet>
  )
}
