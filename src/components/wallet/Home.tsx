'use client'

import { useEffect, useRef, useState } from 'react'
import { daysBetween, daysText, formatDate, formatNumber } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { shareHref, type WalletState } from '@/lib/guide/store/wallet-state'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { useToday } from '@/lib/hooks/use-today'
import { CardPic } from '@/components/ui/CardPic'
import { Picker, type PickerHandle } from './Picker'
import { PointsField } from './PointsField'
import { Results } from './Results'
import { changesAhead, effectiveWhen, EXAMPLE_STATE, isExample, sharedFromQuery, startCards } from './model'

const START = startCards(data, 8)

function names(slugs: string[]): string {
  const list = slugs.map((s) => data.card(s)?.shortName ?? s)
  return list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
}

/** One line when a held card has an announced rate change, with a switch that recalculates the list. */
function ChangeNotice({ cards, today, chosen, onChoose }: { cards: string[]; today: string; chosen: string; onChoose: (when: 'today' | string) => void }) {
  const ahead = changesAhead(data, cards, today)
  if (!ahead.length) return null
  const first = ahead[0]
  const selected = chosen === 'today' || chosen <= today || !ahead.some((a) => a.date === chosen) ? 'today' : chosen
  return (
    <div className="wl-change pm-notice pm-notice--warn">
      <p>
        {names(first.cards)} rates change on <time dateTime={first.date}>{formatDate(first.date)}</time>, {daysText(daysBetween(today, first.date))}.
      </p>
      <div className="wl-change__switch" role="group" aria-label="Rates to use">
        {[{ value: 'today', label: 'Today' }, ...ahead.map((a) => ({ value: a.date, label: `From ${formatDate(a.date).replace(/ \d{4}$/, '')}` }))].map((o) => (
          <button key={o.value} type="button" aria-pressed={selected === o.value} className="pm-btn pm-btn--sm pm-btn--quiet" onClick={() => onChoose(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function CopyLink({ state }: { state: WalletState }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')
  const href = typeof window === 'undefined' ? '' : `${window.location.origin}${shareHref(state)}`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(href)
      setCopied('yes')
    } catch {
      setCopied('failed')
    }
  }
  return (
    <div className="wl-share">
      <button type="button" className="pm-btn pm-btn--sm pm-btn--quiet" onClick={copy}>Copy link</button>
      <span role="status" className="wl-share__status">
        {copied === 'yes' ? 'Link copied. Anyone who opens it sees these cards and points.' : copied === 'failed' ? <>Copy this link: <input className="pm-input wl-share__input" readOnly value={href} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} /></> : 'Share these cards and points by link.'}
      </span>
    </div>
  )
}

/**
 * The home page's wallet: the cards the reader holds and their points, then
 * where the points can go. The server renders the empty wallet; a saved or
 * shared wallet replaces it after hydration (the empty state's picker is
 * hidden before paint for those readers; see src/lib/guide/store/prepaint.tsx).
 */
export function WalletHome() {
  const { state, store, hydrated } = useWallet()
  const search = useSearch()
  const shared = hydrated && search ? sharedFromQuery(data, search) : null
  const [sharedWhen, setSharedWhen] = useState<'today' | string>('today')
  const view: WalletState = shared ? { ...shared, when: sharedWhen === 'today' ? shared.when : sharedWhen } : state
  const readOnly = shared !== null
  const today = useToday()
  const when = effectiveWhen(view.when, today)
  const held = view.cards.map((c) => c.card)
  const holdings = view.cards.filter((c) => (c.balance ?? 0) > 0)
  const picker = useRef<PickerHandle>(null)
  const inputs = useRef(new Map<string, HTMLInputElement>())
  const focusNext = useRef<string | null>(null)

  // After a card is added, its points field takes the focus: one tap, then type.
  useEffect(() => {
    const slug = focusNext.current
    const el = slug ? inputs.current.get(slug) : null
    if (!el) return
    focusNext.current = null
    el.focus()
    el.scrollIntoView({ block: 'nearest' })
  }, [state.cards])

  const add = (slug: string) => {
    focusNext.current = slug
    store.addCard(slug)
  }
  const choose = (w: 'today' | string) => (readOnly ? setSharedWhen(w) : store.setWhen(w))
  const hydratedAttr = hydrated ? { 'data-hydrated': '' } : {}

  return (
    <div className="wl-board" data-split={view.cards.length > 0 ? '' : undefined}>
      <section aria-labelledby="wl-cards-h" className="wl-section wl-wallet">
        <h2 id="wl-cards-h" className="pm-h2">{readOnly ? 'Their cards' : 'Your cards'}</h2>
        {shared ? (
          <div className="wl-banner pm-notice" role="note">
            <p>
              This is a wallet someone shared with you.
              {state.cards.length ? ` Making it yours replaces the ${formatNumber(state.cards.length)} ${state.cards.length === 1 ? 'card' : 'cards'} in your wallet.` : ''}
            </p>
            <div className="wl-banner__actions">
              <button type="button" className="pm-btn pm-btn--sm" onClick={() => { store.set(view); replaceSearch('') }}>Make it mine</button>
              {state.cards.length ? <button type="button" className="pm-textbtn" onClick={() => replaceSearch('')}>Back to my wallet</button> : null}
            </div>
          </div>
        ) : null}

        {view.cards.length === 0 ? (
          <div className="pm-empty-only" {...hydratedAttr}>
            <p className="wl-hint">Tap a card you hold.</p>
            <ul className="wl-start">
              {START.map((slug, i) => {
                const c = data.card(slug)!
                return (
                  <li key={slug} data-extra={i >= 6 ? '' : undefined}>
                    <button type="button" className="wl-start__card pm-grow" onClick={() => add(slug)}>
                      <span className="pm-well wl-start__well"><CardPic card={c} priority={i < 6} /></span>
                      <span className="wl-start__name">{c.shortName}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <div className="wl-start__more">
              <button type="button" className="pm-btn pm-btn--quiet" onClick={() => picker.current?.open()}>All {formatNumber(data.cards.length)} cards</button>
              <button type="button" className="pm-textbtn" onClick={() => store.set(EXAMPLE_STATE)}>Try an example</button>
            </div>
          </div>
        ) : (
          <>
            <ul className="wl-tiles">
              {view.cards.map((h) => {
                const c = data.card(h.card)
                if (!c) return null
                const inputId = `wl-pts-${c.slug}`
                return (
                  <li key={c.slug} className="wl-tile">
                    <span className="wl-tile__pic"><CardPic card={c} /></span>
                    <div className="wl-tile__top">
                      <span className="wl-tile__name">{c.name}</span>
                      {readOnly ? null : (
                        <button type="button" className="wl-tile__remove" aria-label={`Remove ${c.name}`} onClick={() => store.removeCard(c.slug)}>×</button>
                      )}
                    </div>
                    {readOnly ? (
                      <p className="wl-tile__pts"><span className="pm-num">{h.balance === null ? 'No points entered' : formatNumber(h.balance)}</span> {h.balance === null ? '' : c.pointsName}</p>
                    ) : (
                      <>
                        <label htmlFor={inputId} className="pm-fieldlabel">{c.pointsName}</label>
                        <PointsField
                          id={inputId}
                          ref={(el) => {
                            if (el) inputs.current.set(c.slug, el)
                            else inputs.current.delete(c.slug)
                          }}
                          value={h.balance}
                          onChange={(n) => store.setBalance(c.slug, n)}
                          placeholder="Points"
                        />
                      </>
                    )}
                  </li>
                )
              })}
              {readOnly ? null : (
                <li className="wl-tile wl-tile--add">
                  <button type="button" className="wl-addcard" onClick={() => picker.current?.open()}>
                    <span aria-hidden className="wl-addcard__plus">+</span>
                    Add a card
                  </button>
                </li>
              )}
            </ul>
            {!readOnly && isExample(state) ? <p className="wl-note">Example balances of {formatNumber(EXAMPLE_POINTS)} on each card. Type your own, or remove the cards you do not hold.</p> : null}
          </>
        )}
      </section>

      {view.cards.length > 0 ? (
        <section aria-labelledby="wl-reach-h" className="wl-section wl-reach">
          <h2 id="wl-reach-h" className="pm-h2">Where {readOnly ? 'the' : 'your'} points can go</h2>
          {holdings.length === 0 ? (
            <p className="wl-hint">Type the points on {view.cards.length === 1 ? 'the card' : 'a card'} to see the miles they become in every airline and hotel programme it reaches.</p>
          ) : (
            <>
              <p className="wl-hint">Each figure is what you get by sending all {readOnly ? 'the' : 'your'} points to that one programme.</p>
              <ChangeNotice cards={held} today={today} chosen={view.when} onChoose={choose} />
              <Results holdings={holdings} when={when} today={today} />
              {readOnly ? null : <CopyLink state={state} />}
            </>
          )}
        </section>
      ) : null}

      <Picker ref={picker} held={held} onPick={add} />
    </div>
  )
}
