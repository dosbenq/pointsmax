'use client'

import Link from 'next/link'
import { useCallback, useMemo, useState } from 'react'
import type { ClientCard } from '@/lib/guide/calc'
import { formatDate, formatNumber } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS, RATES_CHECKED } from '@/lib/guide/client-data'
import { WalletMaterialSwitch } from '@/components/guide/art/wallet/WalletSurface'
import { Spot } from '@/components/guide/art/spots/Spots'
import { IconAdd, IconShare } from '@/components/guide/art/icons/Icon'
import { Container, Surface } from '@/components/ui/Surface'
import { StickyActionBar } from '@/components/ui/StickyActionBar'
import { showToast } from '@/components/ui/Toast'
import { AddCards } from './AddCards'
import { ChangingSoon } from './ChangingSoon'
import { Contents } from './Contents'
import { EXAMPLES } from './examples'
import { Goals } from './Goals'
import { InHand } from './InHand'
import { cardReachCounts, rankReach } from './model'
import { NextInWallet } from './NextInWallet'
import { PointsBecome } from './PointsBecome'
import { ReadBand } from './ReadBand'
import { Postcard, SharedCaption, ShareControls } from './Share'
import { useWalletView } from './view'
import { WalletObject } from './WalletObject'
import './wallet-page.css'

const ADD_ID = 'wl-add'

function balanceText(card: ClientCard, balance: number | null, label: string | null) {
  return (
    <div className="wl-back">
      <span className="wl-back__label">{label ?? 'Balance'}</span>
      {balance !== null ? (
        <span className="wl-back__value"><span className="pm-num">{formatNumber(balance)}</span> <span className="wl-back__unit">{card.pointsName}</span></span>
      ) : (
        <span className="wl-back__value wl-back__value--none">No balance entered</span>
      )}
    </div>
  )
}

/**
 * /wallet: the reader's cards in a physical wallet, read as one sentence,
 * counted in tiles and charts, turned into miles within every cap, checked
 * against announced changes and goals, with three reasoned suggestions, and
 * shareable by link. New readers see a complete example, computed through
 * the same components; a share link opens the sharer's wallet read-only.
 */
export function WalletApp({ buildDate }: { buildDate: string }) {
  const v = useWalletView(buildDate)
  const { mode, state, ins, hydrated, editable, store } = v
  const reach = useMemo(() => cardReachCounts(data), [])
  const [heldRaw, setHeld] = useState<string | null>(null)
  const [flipped, setFlipped] = useState<string[]>([])
  const [leaving, setLeaving] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const [announce, setAnnounce] = useState('')
  const [firstRun, setFirstRun] = useState(false)

  const cards = useMemo(() => state.cards.map((c) => data.card(c.card)).filter((c): c is ClientCard => c !== undefined), [state.cards])
  const balances = useMemo(() => Object.fromEntries(state.cards.map((c) => [c.card, c.balance])), [state.cards])
  const n = cards.length
  const balanceLabel = mode === 'example' ? 'Example balance' : mode === 'shared' ? 'Their balance' : null
  const goalLabel = mode === 'example' ? 'Example goal' : mode === 'shared' ? 'Their goal' : null
  const isWallet = mode === 'own' || mode === 'example' || mode === 'shared'

  // A card that left the wallet cannot stay in hand.
  const held = heldRaw && cards.some((c) => c.slug === heldRaw) ? heldRaw : null
  // A new example or wallet starts with every card face up and put down.
  const sceneKey = `${mode}|${v.example.id}`
  const [scene, setScene] = useState(sceneKey)
  if (scene !== sceneKey) {
    setScene(sceneKey)
    setFlipped([])
    setHeld(null)
  }
  if (firstRun && n > 1) setFirstRun(false)

  const toggleFlip = useCallback((slug: string) => setFlipped((f) => (f.includes(slug) ? f.filter((x) => x !== slug) : [...f, slug])), [])

  const remove = useCallback((slug: string) => {
    const before = store.getState()
    const name = data.card(slug)?.name ?? slug
    store.removeCard(slug)
    setLeaving(null)
    showToast({ text: `${name} taken out of your wallet.`, action: { label: 'Undo', onClick: () => store.set(before) } })
  }, [store])

  const toggleFromPicker = (slug: string) => {
    const name = data.card(slug)?.name ?? slug
    if (!editable) {
      v.startOwn([slug])
      setFirstRun(true)
      setAnnounce(`${name} is the first card in your wallet.`)
      return
    }
    const has = store.getState().cards.some((c) => c.card === slug)
    if (has) {
      remove(slug)
      return
    }
    const wasEmpty = store.getState().cards.length === 0
    if (v.addCard(slug)) {
      if (wasEmpty) setFirstRun(true)
      setAnnounce(`${name} added to your wallet.`)
    }
  }

  const addSuggestion = (slug: string) => {
    const name = data.card(slug)?.name ?? slug
    if (mode === 'example') {
      const before = store.getState()
      v.startOwn([...v.example.cards, slug])
      showToast({ text: `Your wallet starts from the example, with ${name} added.`, action: { label: 'Undo', onClick: () => store.set(before) } })
      return
    }
    const before = store.getState()
    if (v.addCard(slug)) {
      showToast({ text: `${name} added to your wallet.`, action: { label: 'Undo', onClick: () => store.set(before) } })
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }
  }

  const walletObject = (
    <WalletObject
      cards={cards}
      material={state.material}
      held={held}
      onHold={setHeld}
      flipped={flipped}
      onFlip={toggleFlip}
      back={(c) => balanceText(c, balances[c.slug] ?? null, balanceLabel)}
      onMove={editable ? (from, to) => store.moveCard(from, to) : undefined}
      onRequestRemove={editable ? setLeaving : undefined}
      leaving={leaving}
      onRemove={remove}
      onAnnounce={setAnnounce}
      scene={sceneKey}
      label={mode === 'own' ? 'Your wallet' : mode === 'shared' ? 'The shared wallet' : mode === 'empty' ? 'Your empty wallet' : 'Example wallet'}
    />
  )

  const heldIndex = held ? cards.findIndex((c) => c.slug === held) : -1
  const heldCard = heldIndex >= 0 ? cards[heldIndex] : null
  const focusBalances = () => {
    const first = document.querySelector<HTMLInputElement>('.wl-contents input')
    first?.focus()
    first?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  const label = mode === 'example' ? 'An example wallet' : mode === 'shared' ? 'A shared wallet' : mode === 'own' ? `Your wallet · ${formatNumber(n)} ${n === 1 ? 'card' : 'cards'}` : mode === 'empty' ? 'Your wallet · empty' : 'A wallet link'

  return (
    <>
      <Surface tone="paper" pad="none" className="wl-hero">
        <Container>
          <div className="wl-intro">
            <p className="pm-label">Wallet</p>
            {/* Both titles are rendered; the prepaint script's html[data-wallet-view] picks one before paint, so a shared link never shifts the page. */}
            <h1 className="wl-h1"><span className="wl-h1__own">Your wallet</span><span className="wl-h1__shared">A wallet, shared with you</span></h1>
            <p className="wl-lede">Put the cards you hold in one wallet and see what their points become together, within every cap. Kept in this browser; shared by link, no account.</p>
          </div>

          <div className="wl-bar">
            <p className="wl-bar__label wl-veil" data-hydrated={hydrated ? '' : undefined}>
              <span className="wl-bar__dot" data-mode={mode} aria-hidden />{label}
            </p>
            <div className="wl-bar__actions wl-veil" data-hydrated={hydrated ? '' : undefined}>
              {mode === 'own' || mode === 'empty' ? (
                <button type="button" id={ADD_ID} className="pm-btn" onClick={() => setPicking(true)}><IconAdd size={18} />Add a card</button>
              ) : (
                <button type="button" id={ADD_ID} className="pm-btn" onClick={() => setPicking(true)}>{mode === 'shared' ? 'Make your own' : <>Start your own<span className="wl-hide-phone">&nbsp;wallet</span></>}</button>
              )}
              {mode === 'own' && n > 0 ? <a href="#share" className="pm-btn pm-btn--ghost wl-hide-phone"><IconShare size={18} />Share</a> : null}
            </div>
          </div>

          {mode === 'broken-link' ? (
            <div className="wl-state">
              <Spot name="error" size={160} />
              <div>
                <h2 className="font-display text-g-h2 text-fg">This wallet link could not be read</h2>
                <p className="mt-3 max-w-[34rem] text-g-body text-fg-soft">It may have been cut short when it was copied. Ask for the link again, or start your own wallet.</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button type="button" className="pm-btn" onClick={() => setPicking(true)}>Start your own wallet</button>
                  <button type="button" className="pm-btn pm-btn--ghost" onClick={v.showExample}>See an example</button>
                </div>
              </div>
            </div>
          ) : (
            <>

              <div className="wl-stage" data-shared={mode === 'shared' ? '' : undefined}>
                {walletObject}
                {heldCard ? (
                  <InHand
                    card={heldCard}
                    index={heldIndex}
                    count={n}
                    reach={reach.get(heldCard.slug) ?? 0}
                    flipped={flipped.includes(heldCard.slug)}
                    onFlip={() => toggleFlip(heldCard.slug)}
                    onMove={editable ? (to) => store.moveCard(heldIndex, to) : undefined}
                    onRemove={editable ? () => setLeaving(heldCard.slug) : undefined}
                    onPutDown={() => setHeld(null)}
                  />
                ) : null}
                {mode === 'empty' ? (
                  <div className="wl-empty">
                    <Spot name="empty-wallet" size={120} />
                    <div>
                      <p className="font-display text-[1.5rem] leading-tight text-fg">An empty wallet, ready for its first card</p>
                      <p className="mt-2 text-[0.9375rem] text-fg-soft">Every pocket is free. Add a card you hold to see where its points can go.</p>
                      <div className="mt-4 flex flex-wrap gap-3">
                        <button type="button" className="pm-btn" onClick={() => setPicking(true)}><IconAdd size={18} />Add a card</button>
                        <button type="button" className="pm-btn pm-btn--ghost" onClick={v.showExample}>See an example</button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="wl-shared-slot">
                {mode === 'shared' ? (
                  <SharedCaption state={state} ins={ins} read={v.read}>
                    <button type="button" className="pm-btn" onClick={() => setPicking(true)}>Make your own</button>
                    <button type="button" className="pm-btn pm-btn--ghost" onClick={v.adoptShared}>Copy these cards into my wallet</button>
                  </SharedCaption>
                ) : null}
              </div>
              <p className="pm-sr" role="status" aria-live="polite">{announce}</p>


              {firstRun && mode === 'own' && n === 1 ? (
                <div className="wl-firstrun" data-surface="night">
                  <p className="pm-label text-accent">The first card</p>
                  <p className="wl-firstrun__line">{cards[0].name} reaches <span className="pm-num">{formatNumber(ins.programmes.reached)}</span> of {formatNumber(ins.programmes.total)} programmes on its own.</p>
                  <p className="mt-2 text-[0.9375rem] text-fg-soft">Add the other cards you hold to see what they reach together, and a balance to see the miles that arrive.</p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button type="button" className="pm-btn" onClick={() => setPicking(true)}><IconAdd size={18} />Add another card</button>
                    <button type="button" className="pm-btn pm-btn--ghost" onClick={focusBalances}>Enter its balance</button>
                  </div>
                </div>
              ) : null}

              <div className="wl-under">
                <div className="wl-materials">
                  <p className="pm-label mb-3">Material</p>
                  <WalletMaterialSwitch value={state.material} onChange={v.setMaterial} />
                </div>
                {mode === 'example' ? (
                  <div className="wl-examples">
                    <p className="pm-label mb-3">Example wallets</p>
                    <div className="wl-examples__list" role="radiogroup" aria-label="Example wallets">
                      {EXAMPLES.map((e) => (
                        <button key={e.id} type="button" role="radio" aria-checked={v.example.id === e.id} className="wl-example" onClick={() => v.setExample(e.id)}>
                          <span className="wl-example__name">{e.name}</span>
                          <span className="wl-example__cards">{e.cards.map((c) => data.card(c)?.shortName).join(', ')}</span>
                        </button>
                      ))}
                    </div>
                    <button type="button" className="pm-btn pm-btn--ghost mt-4" onClick={v.adoptExample}>Start from these cards</button>
                  </div>
                ) : null}
              </div>

              {isWallet && n > 0 ? (
                <div className="wl-contents-wrap wl-veil" data-hydrated={hydrated ? '' : undefined}>
                  <div className="wl-contents-head">
                    <h2 className="font-display text-g-h3 text-fg">In this wallet</h2>
                    <p className="text-[0.875rem] text-fg-muted">
                      {editable ? 'Balances are optional and stay in this browser.' : mode === 'example' ? `Each card holds an example balance of ${formatNumber(EXAMPLE_POINTS)}.` : 'Read-only.'}
                      {editable && n > 1 ? ' Drag a card in the wallet to reorder, or pick it up and use the arrow keys.' : ''}
                    </p>
                  </div>
                  <Contents
                    cards={cards}
                    balances={balances}
                    reach={reach}
                    editable={editable}
                    exampleBalance={mode === 'example' ? 'example' : mode === 'shared' ? 'shared' : null}
                    held={held}
                    onHold={setHeld}
                    onBalance={(slug, b) => store.setBalance(slug, b)}
                    onRemove={(slug) => setLeaving(slug)}
                    onAdd={editable ? () => setPicking(true) : undefined}
                  />
                </div>
              ) : null}
            </>
          )}
        </Container>
      </Surface>

      {isWallet && n > 0 ? (
        <>
          <Surface tone="paper-deep" aria-label="The wallet, read">
            <Container>
              <div className="wl-veil" data-hydrated={hydrated ? '' : undefined}>
                <ReadBand mode={mode} ins={ins} read={v.read} hasBalances={v.hasBalances} hydrated={hydrated} cardReach={reach} />
              </div>
            </Container>
          </Surface>

          <Surface tone="night" id="become" aria-labelledby="become-h">
            <Container>
              <PointsBecome
                reach={v.reach}
                hasBalances={v.hasBalances}
                dates={v.dates}
                when={v.when}
                onWhen={v.setWhen}
                balanceNote={mode === 'example' ? `Example balances: ${formatNumber(EXAMPLE_POINTS)} on each card.` : mode === 'shared' && v.hasBalances ? 'The balances the sharer included.' : null}
                onEnterBalances={editable ? focusBalances : undefined}
              />
            </Container>
          </Surface>

          {ins.changes.length ? (
            <Surface tone="paper" id="changing-soon" aria-labelledby="changes-h">
              <Container>
                <p className="pm-eyebrow">Announced by the banks</p>
                <h2 id="changes-h" className="mt-3 font-display text-g-h1 font-light text-fg">Changing soon</h2>
                <p className="mt-4 max-w-[40rem] text-g-body text-fg-soft">Cards in {mode === 'own' ? 'your' : 'this'} wallet with a change on the way, and what it does to {mode === 'own' ? 'your' : 'these'} points.</p>
                <ChangingSoon
                  changes={ins.changes}
                  cards={state.cards}
                  hydrated={hydrated}
                  onSee={(w) => {
                    v.setWhen(w)
                    document.getElementById('become')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
                  }}
                />
              </Container>
            </Surface>
          ) : null}

          <Surface tone="paper-deep" id="goals" aria-labelledby="goals-h">
            <Container>
              <p className="pm-eyebrow">Goals</p>
              <h2 id="goals-h" className="mt-3 font-display text-g-h1 font-light text-fg">Miles you are aiming for</h2>
              <p className="mt-4 max-w-[42rem] text-g-body text-fg-soft">Each goal draws on the same balances and caps, in order: what the first one uses is not there for the second. Which card sends what, whether this year’s caps allow it, and what an announced change does to it.</p>
              <Goals
                goals={v.goals}
                editable={editable}
                label={goalLabel}
                canAdd={editable}
                preferred={rankReach(ins.reach).filter((r) => r.best && r.programme.kind === 'airline').map((r) => r.programme.slug)}
                onAdd={(g) => store.addGoal(g)}
                onRemove={(i) => {
                  const before = store.getState()
                  store.removeGoal(i)
                  showToast({ text: 'Goal removed.', action: { label: 'Undo', onClick: () => store.set(before) } })
                }}
                onTarget={(i, target) => {
                  const g = store.getState().goals[i]
                  if (g) store.updateGoal(i, { ...g, target })
                }}
              />
              {mode === 'example' ? <p className="mt-6 text-[0.875rem] text-fg-muted">The example goal is the example balance in miles. Start your own wallet to set goals of your own.</p> : null}
            </Container>
          </Surface>

          {v.suggestions.length ? (
            <Surface tone="paper" aria-labelledby="next-h">
              <Container>
                <p className="pm-eyebrow">What would add the most reach</p>
                <h2 id="next-h" className="mt-3 font-display text-g-h1 font-light text-fg">Next in the wallet</h2>
                <p className="mt-4 max-w-[42rem] text-g-body text-fg-soft">Three cards that would widen what {mode === 'own' ? 'your' : 'this'} wallet reaches, each for a different reason. About reach only, not advice to apply: we do not weigh fees, eligibility or benefits. Cards reported closed to new applicants are never suggested.</p>
                <NextInWallet suggestions={v.suggestions} onAdd={addSuggestion} reach={reach} />
              </Container>
            </Surface>
          ) : null}

          <Surface tone="night" id="share" aria-labelledby="share-h">
            <Container>
              <div className="wl-share-band">
                <div>
                  <p className="pm-eyebrow">{mode === 'own' ? 'Share' : 'Your own'}</p>
                  <h2 id="share-h" className="mt-3 font-display text-g-h1 font-light text-fg">{mode === 'own' ? 'Show someone this wallet' : mode === 'shared' ? 'Make one of your own' : 'Make this yours'}</h2>
                  <p className="mt-4 max-w-[34rem] text-g-body text-fg-soft">
                    {mode === 'own'
                      ? 'A link that opens this wallet read-only, in its material, with the sentence, tiles and suggestions worked out afresh. Your balances stay out unless you include them.'
                      : 'Add the cards you hold, in a minute. They stay in this browser; share them by link if you like. No account, nothing sent anywhere.'}
                  </p>
                  <div className="mt-7">
                    {mode === 'own' ? (
                      <ShareControls state={state} />
                    ) : (
                      <div className="flex flex-wrap gap-3">
                        <button type="button" className="pm-btn" onClick={() => { setPicking(true) }}>{mode === 'shared' ? 'Make your own' : 'Start your own wallet'}</button>
                        {mode === 'example' ? <button type="button" className="pm-btn pm-btn--ghost" onClick={v.adoptExample}>Start from these cards</button> : <button type="button" className="pm-btn pm-btn--ghost" onClick={v.adoptShared}>Copy these cards into my wallet</button>}
                      </div>
                    )}
                  </div>
                </div>
                {mode === 'shared' ? null : <Postcard state={state} ins={ins} read={v.read} caption={mode === 'own' ? 'What the link shows' : 'An example wallet'} />}
              </div>
            </Container>
          </Surface>
        </>
      ) : null}

      <Container className="py-10">
        <p className="text-[0.8125rem] text-fg-muted">Rates checked {formatDate(RATES_CHECKED)} · <Link href="/how-we-check" className="underline underline-offset-2">How we check</Link>. Your wallet stays in this browser; nothing is sent anywhere.</p>
      </Container>

      <AddCards
        open={picking}
        onClose={() => setPicking(false)}
        selected={editable ? state.cards.map((c) => c.card) : []}
        reach={reach}
        onToggle={toggleFromPicker}
        firstRun={!editable}
      />

      {(mode === 'own' || mode === 'empty') && !heldCard ? (
        <StickyActionBar twinId={ADD_ID} className="wl-sticky">
          <button type="button" className="pm-btn" onClick={() => setPicking(true)}><IconAdd size={18} />Add a card</button>
          {n > 0 ? <a href="#share" className="pm-btn pm-btn--ghost"><IconShare size={18} />Share</a> : null}
        </StickyActionBar>
      ) : null}
    </>
  )
}
