'use client'

import { useState } from 'react'
import type { ClientCard } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { useHydrated } from '@/lib/hooks/use-hydrated'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { AddToWallet } from '@/components/ui/AddToWallet'
import { CardPic } from '@/components/ui/CardPic'
import { TransitionLink } from '@/components/ui/view-transitions'
import { vtStyle } from '@/components/ui/vt-names'

export interface IndexCard {
  card: ClientCard
  bankName: string
  /** Programmes it reaches with a stated rate today (from the engine, on the server). */
  reach: number
}

/**
 * Every card as its picture with its name, bank, points currency and reach;
 * bank chips (?bank=) and one search field. The page is prerendered with
 * every card; a ?bank= link is applied before paint by the page's own script
 * (see app/cards/page.tsx), so the grid does not jump on load.
 */
export function CardsIndex({ cards, banks }: { cards: IndexCard[]; banks: { slug: string; name: string }[] }) {
  const hydrated = useHydrated()
  const search = useSearch()
  const fromUrl = new URLSearchParams(search).get('bank')
  const bank = fromUrl && banks.some((b) => b.slug === fromUrl) ? fromUrl : null
  const [q, setQ] = useState('')
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = cards.filter((e) => (!bank || e.card.bank === bank) && words.every((w) => `${e.card.name} ${e.bankName} ${e.card.pointsName}`.toLowerCase().includes(w)))
  const setBank = (slug: string | null) => replaceSearch(slug ? `?bank=${slug}` : '')

  return (
    <>
      <div className="ci-tools">
        <div className="pm-chips" role="group" aria-label="Bank">
          <button type="button" className="pm-chip" aria-pressed={hydrated && !bank} onClick={() => setBank(null)}>All banks</button>
          {banks.map((b) => (
            <button key={b.slug} type="button" className="pm-chip" aria-pressed={bank === b.slug} onClick={() => setBank(bank === b.slug ? null : b.slug)}>
              {b.name}
            </button>
          ))}
        </div>
        <div className="ci-search">
          <label htmlFor="ci-q" className="pm-fieldlabel">Search cards</label>
          <input id="ci-q" type="search" className="pm-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Card, bank or points name" autoComplete="off" />
        </div>
      </div>
      <p className="ci-count pm-muted" role="status">
        {hydrated ? `${formatNumber(shown.length)} ${shown.length === 1 ? 'card' : 'cards'}` : `${formatNumber(cards.length)} cards`}
      </p>
      <ul className="ci-grid" {...(hydrated ? { 'data-hydrated': '' } : {})}>
        {(hydrated ? shown : cards).map(({ card, bankName, reach }) => (
          <li key={card.slug} data-bank={card.bank} className="ci-tile">
            <TransitionLink href={`/cards/${card.slug}`} className="ci-tile__link pm-grow">
              <span className="pm-well ci-tile__well"><CardPic card={card} style={vtStyle('card', card.slug)} /></span>
              <span className="ci-tile__name">{card.name}</span>
            </TransitionLink>
            <p className="ci-tile__meta">{bankName} · {card.pointsName}</p>
            <p className="ci-tile__reach" data-none={reach ? undefined : ''}>{reach ? `Reaches ${formatNumber(reach)} ${reach === 1 ? 'programme' : 'programmes'}` : 'No airline or hotel transfers'}</p>
            <AddToWallet card={card.slug} name={card.name} size="sm" className="ci-tile__add" />
          </li>
        ))}
      </ul>
      {hydrated && shown.length === 0 ? <p className="pm-muted">No card matches. Try fewer words, or all banks.</p> : null}
    </>
  )
}
