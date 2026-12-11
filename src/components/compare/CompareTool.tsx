'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useHydrated } from '@/lib/hooks/use-hydrated'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { useToday } from '@/lib/hooks/use-today'
import { Picker, type PickerHandle } from '@/components/wallet/Picker'
import { PointsField } from '@/components/wallet/PointsField'
import { CardPic } from '@/components/ui/CardPic'
import { Emblem } from '@/components/ui/Emblem'
import { LiveRegion } from '@/components/ui/live-region'
import { StatusMark } from '@/components/ui/StatusMark'
import { cardFacts, cardsFromSearch, compareCards, MAX_CARDS, searchFor, type Cell, type Comparison, type Row, type StartingPair } from './model'

const short = (slug: string) => data.card(slug)?.shortName ?? slug

type Filter = 'all' | 'shared' | `only:${string}`

function CellBody({ cell, row, when, usual }: { cell: Cell; row: Row; when: string; usual: string | null }) {
  const p = row.programme
  if (cell.status === 'no-route') return <span className="pm-muted">Not reached</span>
  if (cell.status === 'unconfirmed') return <span className="cx-quiet"><StatusMark tier="unconfirmed" /> No figures: we could not confirm this route.</span>
  if (cell.status === 'unclear') return <span className="cx-quiet">No rate stated from {formatDate(when)}.</span>
  return (
    <>
      <span className="cx-rateline">
        <span className="pm-num cx-rate">{ratioText(cell.ratio!)}</span>
        {cell.tier === 'reported' ? <StatusMark tier="reported" /> : null}
        {row.better === cell.card ? <span className="cx-mark">Better</span> : row.only === cell.card ? <span className="cx-mark">Only this card</span> : null}
      </span>
      {cell.miles !== null ? <span className="cx-miles"><span className="pm-num">{formatNumber(cell.miles)}</span> {unitWord(p.kind, cell.miles)}</span> : null}
      {cell.limit && cell.limit !== usual ? <span className="cx-limit">Limit: {cell.limit}</span> : null}
    </>
  )
}

function Table({ c, filter, when }: { c: Comparison; filter: Filter; when: string }) {
  const rows = c.rows.filter((r) => {
    if (filter === 'all') return true
    if (filter === 'shared') return c.shared.includes(r.programme.slug)
    return r.only === filter.slice(5)
  })
  return (
    <table className="pm-table cx-table">
      <caption className="pm-sr">Each programme with each card’s rate{c.byMiles ? ', what its points become' : ''} and its limit</caption>
      <thead>
        <tr>
          <th scope="col">Programme</th>
          {c.cards.map((card) => <th key={card} scope="col">{short(card)}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.programme.slug}>
            <td data-head="">
              <Link href={`/programs/${r.programme.slug}`} className="cx-prog">
                <Emblem slug={r.programme.slug} size={28} />
                <span>
                  <span className="cx-prog__name">{r.programme.name}</span>
                  <span className="cx-prog__group">{r.group}</span>
                </span>
              </Link>
            </td>
            {r.cells.map((cell, i) => (
              <td key={cell.card} data-label={short(cell.card)} {...(r.better === cell.card || r.only === cell.card ? { 'data-better': '' } : {})}>
                <CellBody cell={cell} row={r} when={when} usual={c.sides[i]?.usualLimit ?? null} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/**
 * Two or three cards side by side. The cards live in the URL (?cards=a,b,c)
 * so a comparison can be shared; each card's points field fills its column
 * of the table. Every figure is compareCards() (model.ts), from the engine.
 * The page is prerendered empty; a ?cards= link is hidden before paint until
 * this has read it (see app/compare/page.tsx), so nothing jumps.
 */
export function CompareTool({ pairs, review }: { pairs: StartingPair[]; /** Rating, fee and earning per card, from the server (card reviews). */ review?: Record<string, { term: string; detail: string }[]> }) {
  const hydrated = useHydrated()
  const search = useSearch()
  const today = useToday()
  const cards = cardsFromSearch(data, search)
  const [points, setPoints] = useState<Record<string, number | null>>({})
  const [filter, setFilter] = useState<Filter>('all')
  const picker = useRef<PickerHandle>(null)
  const c = compareCards(data, cards, points, today)
  const set = (next: string[]) => {
    replaceSearch(searchFor(next))
    setFilter('all')
  }
  const add = (slug: string) => set([...cards, slug].slice(0, MAX_CARDS))
  const remove = (slug: string) => {
    set(cards.filter((x) => x !== slug))
    setPoints((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== slug)))
  }
  const filters: { id: Filter; label: string; n: number }[] = c.cards.length > 1
    ? [
        { id: 'all', label: 'All', n: c.rows.length },
        { id: 'shared', label: c.cards.length === 2 ? 'Both reach' : 'All reach', n: c.shared.length },
        ...c.sides.map((s) => ({ id: `only:${s.card}` as Filter, label: `Only ${short(s.card)}`, n: s.only.length })),
      ]
    : []

  return (
    <div className="cx-tool" {...(hydrated ? { 'data-hydrated': '' } : {})}>
      <ul className="cx-cards" data-count={cards.length || 2}>
        {cards.map((slug) => {
          const card = data.card(slug)!
          const side = c.sides.find((s) => s.card === slug)
          const id = `cx-pts-${slug}`
          return (
            <li key={slug} className="cx-card">
              <Link href={`/cards/${slug}`} className="cx-card__pic pm-grow" tabIndex={-1} aria-hidden>
                <CardPic card={card} />
              </Link>
              <div className="cx-card__top">
                <Link href={`/cards/${slug}`} className="cx-card__name">{card.name}</Link>
                <button type="button" className="cx-card__remove" aria-label={`Remove ${card.name}`} onClick={() => remove(slug)}>×</button>
              </div>
              <label htmlFor={id} className="pm-fieldlabel">Your {card.pointsName}</label>
              <PointsField id={id} value={points[slug] ?? null} onChange={(n) => setPoints((p) => ({ ...p, [slug]: n }))} placeholder="Points" />
              {/* The card's facts: a definition list that cardFacts() (model.ts) fills; the card reviews add fees, earn rate and rating there. */}
              <dl className="cx-facts">
                {[...(review?.[slug] ?? []), ...cardFacts(data, slug, side, today)].map((f) => (
                  <div key={f.term}><dt>{f.term}</dt><dd>{f.detail}</dd></div>
                ))}
              </dl>
            </li>
          )
        })}
        {Array.from({ length: Math.max(cards.length < MAX_CARDS ? 1 : 0, 2 - cards.length) }, (_, i) => (
          <li key={`add-${i}`} className="cx-card cx-card--add">
            <button type="button" className="cx-add" onClick={() => picker.current?.open()}>
              <span aria-hidden className="cx-add__plus">+</span>
              {cards.length === 0 && i === 0 ? 'Pick a card' : cards.length < 2 ? 'Pick a second card' : 'Add a third card'}
            </button>
          </li>
        ))}
      </ul>

      {cards.length === 0 && pairs.length ? (
        <div className="cx-pairs">
          <p className="pm-fieldlabel" id="cx-pairs-h">Or start from a pair</p>
          <ul className="pm-chips" aria-labelledby="cx-pairs-h">
            {pairs.map((p) => (
              <li key={p.cards.join()}>
                <button type="button" className="pm-btn pm-btn--sm pm-btn--quiet" onClick={() => set([...p.cards])}>
                  {short(p.cards[0])} and {short(p.cards[1])}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {c.cards.length === 1 ? <p className="cx-hint">Pick a second card to see them side by side.</p> : null}

      {c.cards.length > 1 ? (
        <>
          <section aria-labelledby="cx-sum-h" className="cx-section">
            <h2 id="cx-sum-h" className="pm-h2">In short</h2>
            <ul className="cx-summary">
              {c.summary.map((s) => <li key={s}>{s}</li>)}
            </ul>
            <LiveRegion text={c.summary.slice(0, 2).join(' ')} />
          </section>
          <section aria-labelledby="cx-table-h" className="cx-section">
            <h2 id="cx-table-h" className="pm-h2">Programme by programme</h2>
            <p className="cx-hint">{c.byMiles ? 'Better means more miles or points from the balances you typed, within each limit.' : 'Better means the better rate. Type each card’s points to compare the miles they become, within each limit.'} A limit is shown where it differs from the card’s usual limit above.</p>
            <div className="pm-chips cx-filter" role="group" aria-label="Show">
              {filters.map((f) => (
                <button key={f.id} type="button" className="pm-btn pm-btn--sm pm-btn--quiet" aria-pressed={filter === f.id} disabled={f.n === 0} onClick={() => setFilter(f.id)}>
                  {f.label} <span className="pm-num cx-filter__n">{formatNumber(f.n)}</span>
                </button>
              ))}
            </div>
            <Table c={c} filter={filter} when={today} />
          </section>
        </>
      ) : null}

      <Picker ref={picker} held={cards} onPick={add} title="Pick a card to compare" heldNote="Already in this comparison" />
    </div>
  )
}
