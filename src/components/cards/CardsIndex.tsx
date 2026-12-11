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
import { SORTS, sortCards, type IndexFacts, type SortKey } from './card-sort'

export interface IndexCard {
  card: ClientCard
  bankName: string
  /** Rating, annual fee and miles per Rs 100, worked out on the server. */
  facts: IndexFacts
}

/**
 * Every card as its picture with its score, name, bank, points currency,
 * annual fee and who it suits;
 * bank chips (?bank=) and one search field. The page is prerendered with
 * every card; a ?bank= link is applied before paint by the page's own script
 * (see app/cards/page.tsx), so the grid does not jump on load.
 */
export function CardsIndex({ cards, banks }: { cards: IndexCard[]; banks: { slug: string; name: string }[] }) {
  const hydrated = useHydrated()
  const search = useSearch()
  const params = new URLSearchParams(search)
  const fromUrl = params.get('bank')
  const sortParam = params.get('sort')
  const sort: SortKey = SORTS.some((x) => x.key === sortParam) ? (sortParam as SortKey) : 'suggested'
  const bank = fromUrl && banks.some((b) => b.slug === fromUrl) ? fromUrl : null
  const [q, setQ] = useState('')
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = sortCards(cards, sort).filter((e) => (!bank || e.card.bank === bank) && words.every((w) => `${e.card.name} ${e.bankName} ${e.card.pointsName}`.toLowerCase().includes(w)))
  const go = (b: string | null, o: SortKey) => {
    const q = new URLSearchParams()
    if (b) q.set('bank', b)
    if (o !== 'suggested') q.set('sort', o)
    const str = q.toString()
    replaceSearch(str ? `?${str}` : '')
  }
  const setBank = (slug: string | null) => go(slug, sort)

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
      <div className="ci-sort">
        <label htmlFor="ci-sort" className="pm-fieldlabel">Sort by</label>
        <select id="ci-sort" className="pm-input ci-sort__select" value={hydrated ? sort : 'suggested'} onChange={(e) => go(bank, e.target.value as SortKey)}>
          {SORTS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
      </div>
      <p className="ci-count pm-muted" role="status">
        {hydrated ? `${formatNumber(shown.length)} ${shown.length === 1 ? 'card' : 'cards'}` : `${formatNumber(cards.length)} cards`}
      </p>
      <ul className="ci-grid" {...(hydrated ? { 'data-hydrated': '' } : {})}>
        {(hydrated ? shown : cards).map(({ card, bankName, facts }) => (
          <li key={card.slug} data-bank={card.bank} data-card={card.slug} className="ci-tile">
            <TransitionLink href={`/cards/${card.slug}`} className="ci-tile__link pm-grow">
              <span className="pm-well ci-tile__well">
                <CardPic card={card} style={vtStyle('card', card.slug)} />
                <span className="ci-score" data-rated={facts.rating !== null ? '' : undefined}>
                  {facts.rating !== null ? <><span className="ci-score__n">{facts.rating.toFixed(1)}</span><span className="pm-sr"> out of 5</span></> : <span className="ci-score__nr">Not rated</span>}
                </span>
              </span>
              <span className="ci-tile__name">{card.name}</span>
            </TransitionLink>
            <p className="ci-tile__meta">{bankName} · {card.pointsName}</p>
            <p className="ci-tile__fee">{facts.feeText}</p>
            {facts.bestFor ? <p className="ci-tile__best"><span className="pm-sr">Best for: </span>{facts.bestFor}</p> : null}
            <AddToWallet card={card.slug} name={card.name} size="sm" className="ci-tile__add" />
          </li>
        ))}
      </ul>
      {hydrated && shown.length === 0 ? <p className="pm-muted">No card matches. Try fewer words, or all banks.</p> : null}
    </>
  )
}
