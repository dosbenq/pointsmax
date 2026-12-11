'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { daysBetween, daysText, formatDate, formatNumber, unitWord } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { MATERIAL_KEY } from '@/lib/guide/store/wallet-keys'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { MAX_CARDS, shareHref, type WalletState } from '@/lib/guide/store/wallet-state'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { useToday } from '@/lib/hooks/use-today'
import { CardPic } from '@/components/ui/CardPic'
import { walletSummary } from './facts'
import { InHand } from './InHand'
import { DEFAULT_MATERIAL, isMaterial, MATERIALS, type MaterialId } from './materials'
import { Picker, type PickerHandle } from './Picker'
import { PointsField } from './PointsField'
import { Results } from './Results'
import { Shelf } from './Shelf'
import { changesAhead, effectiveWhen, EXAMPLE_STATE, isExample, sharedFromQuery } from './model'

function names(slugs: string[]): string {
  const list = slugs.map((s) => data.card(s)?.shortName ?? s)
  return list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
}

// ---- The material: a look kept in this browser (not wallet data), followed across tabs ----
const MATERIAL_EVENT = 'pm-material'
function readMaterial(): MaterialId {
  try {
    const m = window.localStorage.getItem(MATERIAL_KEY)
    return isMaterial(m) ? m : DEFAULT_MATERIAL
  } catch {
    return DEFAULT_MATERIAL
  }
}
function subscribeMaterial(cb: () => void): () => void {
  window.addEventListener(MATERIAL_EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(MATERIAL_EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}
function saveMaterial(m: MaterialId) {
  try {
    window.localStorage.setItem(MATERIAL_KEY, m)
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
  document.documentElement.dataset.material = m
  window.dispatchEvent(new Event(MATERIAL_EVENT))
}

function MaterialSwitch({ value, onChange }: { value: MaterialId; onChange: (m: MaterialId) => void }) {
  return (
    <fieldset className="wo-switch">
      <legend className="wo-switch__legend">Material</legend>
      {MATERIALS.map((m) => (
        <label key={m.id} className="wo-switch__chip" title={m.description}>
          <input type="radio" name="wo-material" value={m.id} checked={value === m.id} onChange={() => onChange(m.id)} aria-label={`${m.name}: ${m.description}`} />
          <span className="wo-swatch" data-m={m.id} aria-hidden />
          <span aria-hidden>{m.name}</span>
        </label>
      ))}
    </fieldset>
  )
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
 * The wallet page: the wallet as an object (Shelf), the card in hand or the
 * points on each card, and what the points can become (Results). The server
 * renders the empty wallet; a saved or shared wallet replaces it after
 * hydration (hidden before paint for those readers, so nothing flashes or
 * moves; see src/lib/guide/store/prepaint.tsx).
 */
export function WalletPage() {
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
  const material = useSyncExternalStore(subscribeMaterial, readMaterial, () => DEFAULT_MATERIAL)
  const [pickedRaw, setPicked] = useState<string | null>(null)
  const picked = pickedRaw && held.includes(pickedRaw) ? pickedRaw : null
  const picker = useRef<PickerHandle>(null)
  const handField = useRef<HTMLInputElement>(null)
  const listFields = useRef(new Map<string, HTMLInputElement>())
  const focusHand = useRef(false)
  const panel = useRef<HTMLDivElement>(null)

  // A card just picked (or just added) puts its points field under the reader's finger.
  useEffect(() => {
    if (!picked || !focusHand.current) return
    focusHand.current = false
    const el = handField.current
    if (el) el.focus({ preventScroll: true })
    panel.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [picked])

  const pick = (slug: string) => {
    if (picked === slug) {
      setPicked(null)
      return
    }
    focusHand.current = true
    setPicked(slug)
  }
  const add = (slug: string) => {
    store.addCard(slug)
    focusHand.current = true
    setPicked(slug)
  }
  const remove = (slug: string) => {
    store.removeCard(slug)
    setPicked(null)
  }
  const choose = (w: 'today' | string) => (readOnly ? setSharedWhen(w) : store.setWhen(w))
  const summary = holdings.length ? walletSummary(data, holdings, when) : null
  const pickedCard = picked ? view.cards.find((c) => c.card === picked) ?? null : null
  const canAdd = !readOnly && view.cards.length < MAX_CARDS

  return (
    <div className="wl-app pm-empty-only" {...(hydrated ? { 'data-hydrated': '' } : {})}>
      {shared ? (
        <div className="wl-banner pm-notice" role="note">
          <p>
            This is a wallet someone shared with you: their cards and points, not yours.
            {state.cards.length ? ` Making it yours replaces the ${formatNumber(state.cards.length)} ${state.cards.length === 1 ? 'card' : 'cards'} in your wallet.` : ''}
          </p>
          <div className="wl-banner__actions">
            <button type="button" className="pm-btn pm-btn--sm" onClick={() => { store.set(view); replaceSearch('') }}>Make it mine</button>
            {state.cards.length ? <button type="button" className="pm-textbtn" onClick={() => replaceSearch('')}>Back to my wallet</button> : null}
          </div>
        </div>
      ) : null}

      <div className="wl-object">
        <Shelf
          cards={view.cards}
          material={material}
          picked={picked}
          onPick={pick}
          onAdd={canAdd ? () => picker.current?.open() : undefined}
          readOnly={readOnly}
          label={readOnly ? 'Their wallet' : 'Your wallet'}
          hydrated={hydrated}
        />
        <div className="wl-under">
          <MaterialSwitch value={material} onChange={saveMaterial} />
          {view.cards.length ? (
            <p className="wl-tally">
              {formatNumber(view.cards.length)} {view.cards.length === 1 ? 'card' : 'cards'}
              {summary ? <> · reach {formatNumber(summary.programmes)} programmes</> : null}
            </p>
          ) : null}
        </div>
      </div>

      {view.cards.length === 0 ? (
        <div className="wl-empty">
          <p className="wl-empty__lead">Your wallet is empty. Add the cards you hold and the points on each; we work out the miles and hotel points they become. It stays in this browser.</p>
          <div className="wl-empty__example">
            <button type="button" className="pm-btn pm-btn--quiet" onClick={() => store.set(EXAMPLE_STATE)}>Load an example wallet</button>
            <p className="wl-note">An example to look around with: {names(EXAMPLE_STATE.cards.map((c) => c.card))}, with {formatNumber(EXAMPLE_POINTS)} points on each. Not your cards; clear it whenever you like.</p>
          </div>
        </div>
      ) : (
        <div className="wl-board">
          <div className="wl-panel" ref={panel}>
            {pickedCard ? (
              <InHand
                ref={handField}
                slug={pickedCard.card}
                balance={pickedCard.balance}
                when={when}
                readOnly={readOnly}
                onBalance={(n) => store.setBalance(pickedCard.card, n)}
                onRemove={() => remove(pickedCard.card)}
                onPutDown={() => setPicked(null)}
              />
            ) : (
              <section aria-labelledby="wl-pts-h" className="wl-points">
                <h2 id="wl-pts-h" className="pm-h3">{readOnly ? 'Their points' : 'Points on each card'}</h2>
                {readOnly ? null : <p className="wl-points__hint">Pick up a card on the shelf for its facts.</p>}
                <ul className="wl-plist">
                  {view.cards.map((h) => {
                    const c = data.card(h.card)
                    if (!c) return null
                    const inputId = `wl-pts-${c.slug}`
                    return (
                      <li key={c.slug} className="wl-prow">
                        <button type="button" className="wl-prow__pic" onClick={() => pick(c.slug)} aria-label={`Pick up ${c.name}`}><CardPic card={c} /></button>
                        <div className="wl-prow__text">
                          {readOnly ? (
                            <>
                              <span className="wl-prow__name">{c.name}</span>
                              <span className="wl-prow__pts"><span className="pm-num">{h.balance === null ? 'No points entered' : formatNumber(h.balance)}</span> {h.balance === null ? '' : c.pointsName}</span>
                            </>
                          ) : (
                            <>
                              <label htmlFor={inputId} className="wl-prow__name">{c.shortName} <span className="wl-prow__unit">{c.pointsName}</span></label>
                              <PointsField
                                id={inputId}
                                ref={(el) => {
                                  if (el) listFields.current.set(c.slug, el)
                                  else listFields.current.delete(c.slug)
                                }}
                                value={h.balance}
                                onChange={(n) => store.setBalance(c.slug, n)}
                                placeholder="Points"
                              />
                            </>
                          )}
                        </div>
                        {readOnly ? null : (
                          <button type="button" className="wl-prow__remove" aria-label={`Remove ${c.name}`} onClick={() => remove(c.slug)}>×</button>
                        )}
                      </li>
                    )
                  })}
                </ul>
                {!readOnly && isExample(state) ? <p className="wl-note">Example balances of {formatNumber(EXAMPLE_POINTS)} on each card. Type your own, or remove the cards you do not hold.</p> : null}
              </section>
            )}
          </div>

          <section aria-labelledby="wl-reach-h" className="wl-reach">
            <h2 id="wl-reach-h" className="pm-h2">What {readOnly ? 'the' : 'your'} points can become</h2>
            {holdings.length === 0 ? (
              <p className="wl-hint">Type the points on {view.cards.length === 1 ? 'the card' : 'a card'} to see the miles and hotel points they become in every programme {view.cards.length === 1 ? 'it reaches' : 'your cards reach'}.</p>
            ) : (
              <>
                <p className="wl-hint">
                  {summary?.best ? <>The most: <strong className="pm-num">{formatNumber(summary.best.miles ?? 0)}</strong> {unitWord(summary.best.programme.kind, summary.best.miles ?? 0)} in {summary.best.programme.name}. </> : null}
                  Each figure is what you get by sending all {readOnly ? 'the' : 'your'} points to that one programme, within each bank’s limits.
                </p>
                <ChangeNotice cards={held} today={today} chosen={view.when} onChoose={choose} />
                <Results holdings={holdings} when={when} today={today} />
                {readOnly ? null : <CopyLink state={state} />}
              </>
            )}
          </section>
        </div>
      )}

      <Picker ref={picker} held={held} onPick={add} />
    </div>
  )
}
