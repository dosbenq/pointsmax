'use client'

import Link from 'next/link'
import { useRef, type MouseEvent } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { useHydrated } from '@/lib/hooks/use-hydrated'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { useToday } from '@/lib/hooks/use-today'
import { Picker, type PickerHandle } from '@/components/wallet/Picker'
import { CardPic } from '@/components/ui/CardPic'
import type { CompareEntry } from './entry'
import { ratingOfEntry } from './entry'
import { EXAMPLE_SPEND, headToHead, hookOf, rupees } from './head-to-head'
import { cardsFromSearch, contenders, matchUps, MAX_CARDS, rivals, searchFor, spendFromSearch } from './model'
import { CompareResult } from './CompareResult'

const short = (slug: string) => data.card(slug)?.shortName ?? slug

/** A link that also works as a button: the href for a new tab or no script, the click for this page. */
function pickHandler(go: () => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    go()
  }
}

function Score({ entry }: { entry: CompareEntry | undefined }) {
  const r = ratingOfEntry(entry)
  return 'score' in r
    ? <span className="cx-score"><span className="pm-num cx-score__n">{r.score.toFixed(1)}</span><span className="cx-score__of">/ 5</span></span>
    : <span className="cx-score cx-score--none">Not rated</span>
}

/** A designed pair: the two cards face each other on one stage, with the verdict's gist under the names. */
function MatchUp({ pair, entries, onPick }: { pair: string[]; entries: Record<string, CompareEntry>; onPick: (cards: string[]) => void }) {
  const h = headToHead(data, pair, entries, EXAMPLE_SPEND, 'today')
  const fees = pair.map((s) => entries[s]?.fee?.a)
  return (
    <li>
      <Link href={`/compare${searchFor(pair)}`} className="cx-match pm-grow" onClick={pickHandler(() => onPick(pair))}>
        <span className="cx-match__stage" aria-hidden>
          <span className="cx-match__pic cx-match__pic--a"><CardPic card={data.card(pair[0])!} /></span>
          <span className="cx-vs">vs</span>
          <span className="cx-match__pic cx-match__pic--b"><CardPic card={data.card(pair[1])!} /></span>
        </span>
        <span className="cx-match__body">
          <span className="cx-match__title">{short(pair[0])} <span className="cx-match__vs">vs</span> {short(pair[1])}</span>
          <span className="cx-match__hook">{hookOf(h)}</span>
          <span className="cx-match__meta">
            {fees.every((f) => f !== undefined) ? (fees[0] === fees[1] ? `Both ${rupees(fees[0]!)} a year` : `${rupees(fees[0]!)} and ${rupees(fees[1]!)} a year`) : null}
          </span>
        </span>
      </Link>
    </li>
  )
}

function WalletButton({ onPick }: { onPick: (cards: string[]) => void }) {
  const { state, hydrated } = useWallet()
  const held = state.cards.map((c) => c.card).filter((s) => data.card(s))
  const n = hydrated ? held.length : 0
  // Shown before paint only to readers with a saved wallet (html[data-wallet="own"], see compare.css).
  return (
    <button type="button" className="pm-btn pm-btn--quiet cx-wallet" onClick={() => onPick(held.slice(0, MAX_CARDS))} disabled={hydrated && n === 0}>
      {n === 1 ? 'Start from the card in your wallet' : n > MAX_CARDS ? 'Compare three cards from your wallet' : n > 1 ? `Compare the ${formatNumber(n)} cards in your wallet` : 'Compare the cards in your wallet'}
    </button>
  )
}

/** The start: pick any cards, the wallet's cards, or a match-up people weigh. */
function Start({ entries, onPick, openPicker }: { entries: Record<string, CompareEntry>; onPick: (cards: string[]) => void; openPicker: () => void }) {
  const pairs = matchUps(contenders(data, entries))
  return (
    <div className="cx-start">
      <div className="cx-start__actions">
        <button type="button" className="pm-btn" onClick={openPicker}>Pick two or three cards</button>
        <WalletButton onPick={onPick} />
      </div>
      <section aria-labelledby="cx-pairs-h" className="cx-section">
        <h2 id="cx-pairs-h" className="pm-h2">Match-ups people weigh</h2>
        <p className="cx-hint">Common cards from two banks, with annual fees in the same range. The line under each is our verdict at Rs 1 lakh a month.</p>
        <ul className="cx-matches">
          {pairs.map((p) => <MatchUp key={p.join()} pair={p} entries={entries} onPick={onPick} />)}
        </ul>
      </section>
    </div>
  )
}

/** One card chosen: it waits on its side, facing the cards most often weighed against it. */
function One({ slug, entries, onPick, onRemove, openPicker }: { slug: string; entries: Record<string, CompareEntry>; onPick: (cards: string[]) => void; onRemove: () => void; openPicker: () => void }) {
  const card = data.card(slug)!
  const list = rivals(contenders(data, entries), slug)
  return (
    <div className="cx-one">
      <div className="cx-one__me">
        <Link href={`/cards/${slug}`} className="cx-one__pic pm-grow" tabIndex={-1} aria-hidden><CardPic card={card} priority /></Link>
        <div className="cx-one__name">
          <Link href={`/cards/${slug}`} className="cx-name">{card.name}</Link>
          <Score entry={entries[slug]} />
          <span className="cx-face__meta cx-one__meta">{data.bank(card.bank)?.name ?? card.bank}{card.availability === 'closed' ? ' · Closed to new applicants' : card.availability === 'invitation' ? ' · By invitation' : ''}</span>
        </div>
        <button type="button" className="pm-textbtn cx-one__remove" onClick={onRemove}>Remove</button>
      </div>
      <span className="cx-vs cx-vs--one" aria-hidden>vs</span>
      <section className="cx-one__them" aria-labelledby="cx-rivals-h">
        <h2 id="cx-rivals-h" className="pm-h3">Weigh it against</h2>
        <ul className="cx-rivals">
          {list.map((r) => (
            <li key={r}>
              <Link href={`/compare${searchFor([slug, r])}`} className="cx-rival pm-grow" onClick={pickHandler(() => onPick([slug, r]))}>
                <span className="cx-rival__pic" aria-hidden><CardPic card={data.card(r)!} /></span>
                <span className="cx-rival__text">
                  <span className="cx-rival__name">{short(r)}</span>
                  <span className="cx-rival__meta">{entries[r]?.fee ? `${rupees(entries[r].fee!.a)} a year` : null}</span>
                </span>
                <Score entry={entries[r]} />
              </Link>
            </li>
          ))}
        </ul>
        <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={openPicker}>Pick any card</button>
      </section>
    </div>
  )
}

/**
 * Compare: two or three cards face to face. The cards live in the URL
 * (?cards=a,b,c, and &spend= for a monthly spend other than the example) so
 * a comparison can be shared. The page is prerendered at the start; a ?cards=
 * link is hidden before paint until this has read it (see app/compare/page.tsx).
 * Every figure comes from the engine through head-to-head.ts.
 */
export function CompareTool({ entries }: { entries: Record<string, CompareEntry> }) {
  const hydrated = useHydrated()
  const search = useSearch()
  const today = useToday()
  const cards = cardsFromSearch(data, search)
  const spend = spendFromSearch(search)
  const picker = useRef<PickerHandle>(null)
  const set = (next: string[]) => replaceSearch(searchFor(next.slice(0, MAX_CARDS), spend))
  const add = (slug: string) => set([...cards, slug])
  const remove = (slug: string) => set(cards.filter((x) => x !== slug))
  const openPicker = () => picker.current?.open()

  return (
    <div className="cx-tool" data-count={cards.length} {...(hydrated ? { 'data-hydrated': '' } : {})}>
      {cards.length === 0 ? <Start entries={entries} onPick={(c) => set(c)} openPicker={openPicker} /> : null}
      {cards.length === 1 ? <One slug={cards[0]} entries={entries} onPick={(c) => set(c)} onRemove={() => set([])} openPicker={openPicker} /> : null}
      {cards.length > 1 ? (
        <CompareResult
          cards={cards}
          entries={entries}
          spend={spend}
          when={today}
          onSpend={(n) => replaceSearch(searchFor(cards, n))}
          onRemove={remove}
          onAdd={openPicker}
          onPick={(c) => set(c)}
        />
      ) : null}
      <Picker ref={picker} held={cards} onPick={add} title={cards.length ? 'Add a card to compare' : 'Pick a card to compare'} heldNote="Already in this comparison" />
    </div>
  )
}
