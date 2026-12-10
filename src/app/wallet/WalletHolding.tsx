'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { nextInWallet, readWallet, suggestionReason, SUGGESTION_LABEL, walletInsights, type WalletInsights } from '@/lib/guide/calc'
import { formatDate, formatNumber, ratioText } from '@/lib/guide/calc/format'
import { data, EXAMPLE_WALLET, RATES_CHECKED } from '@/lib/guide/client-data'
import { shareHref, type WalletState } from '@/lib/guide/store/wallet-state'
import { useWalletOrExample } from '@/lib/guide/store/wallet-store'
import { CardObject } from '@/components/ui/CardObject'
import { CardPicker } from '@/components/ui/CardPicker'
import { WalletMaterialSwitch, WalletSurface } from '@/components/guide/art/wallet/WalletSurface'
import { Donut, StatTile } from '@/components/ui/charts'
import { StatRow } from '@/components/ui/editorial'
import { Reveal } from '@/components/ui/Reveal'
import { Sheet } from '@/components/ui/Sheet'
import { showToast } from '@/components/ui/Toast'

export const EXAMPLE_STATE: WalletState = { v: 1, cards: EXAMPLE_WALLET.map((card) => ({ card, balance: null })), when: 'today', material: 'tan-leather', goals: [], active: null }

/** The facts tiles for a wallet: tiles with nothing to say return null, and the row closes up. */
export function WalletTiles({ ins }: { ins: WalletInsights }) {
  const name = (s: string) => data.card(s)?.name ?? s
  const prog = (s: string) => data.programme(s)?.name ?? s
  return (
    <StatRow>
      <StatTile label="Programmes in reach" value={`${ins.programmes.reached} of ${ins.programmes.total}`} sub={`${ins.programmes.airlines} airlines, ${ins.programmes.hotels} hotels`} />
      {ins.signatureBank ? <StatTile label="Signature bank" value={ins.signatureBank.name} sub={`${ins.signatureBank.cards} of ${ins.cards.length} cards`} /> : null}
      {ins.workhorse && ins.cards.length > 1 ? <StatTile label="The workhorse" value={name(ins.workhorse.card)} sub={`Reaches ${ins.workhorse.programmes} programmes`} /> : null}
      {ins.strongestRoute ? <StatTile label="Strongest route" value={ratioText(ins.strongestRoute.ratio)} sub={`${name(ins.strongestRoute.card)} to ${prog(ins.strongestRoute.programme)}`} /> : null}
      {ins.tightestCap ? <StatTile label="Tightest cap" value={formatNumber(ins.tightestCap.allowance.amount)} sub={`${ins.tightestCap.allowance.unit === 'points' ? data.card(ins.tightestCap.card)?.pointsName : ins.tightestCap.allowance.unit} ${ins.tightestCap.allowance.period === 'month' ? 'a month' : 'a year'}, ${name(ins.tightestCap.card)}. ${ins.coverage.cardsWithCap} of ${ins.coverage.cards} cards have a published cap.`} /> : null}
      {ins.changes[0] ? <StatTile label="Changing soon" value={formatDate(ins.changes[0].notice.effective)} sub={`${name(ins.changes[0].card)}: ${ins.changes[0].notice.kind === 'transfer' ? 'transfer rates' : ins.changes[0].notice.kind === 'fee' ? 'annual fee' : 'combining points'}`} /> : null}
    </StatRow>
  )
}

/**
 * The wallet, minimal: a holding implementation that the wallet feature agent
 * replaces. It shows the real pattern: the example wallet is rendered on the
 * server through the same components as the reader's own, which replaces it
 * after hydration (with the frame's size unchanged).
 */
export function WalletHolding({ today }: { today: string }) {
  const { state, isExample, store, hydrated } = useWalletOrExample(EXAMPLE_STATE)
  const [picking, setPicking] = useState(false)
  const [exampleMaterial, setExampleMaterial] = useState<WalletState['material']>('tan-leather')
  const cards = state.cards.map((c) => data.card(c.card)).filter((c) => c !== undefined)
  const ins = useMemo(() => walletInsights(data, state.cards, { today: hydrated ? new Date().toISOString().slice(0, 10) : today }), [state.cards, hydrated, today])
  const read = readWallet(data, ins)
  const suggestions = nextInWallet(ins.gaps)

  const pick = (slug: string) => {
    if (isExample) {
      store.set({ ...EXAMPLE_STATE, cards: [] })
    }
    const has = store.getState().cards.some((c) => c.card === slug)
    if (has) store.removeCard(slug)
    else store.addCard(slug)
    const name = data.card(slug)?.name ?? slug
    showToast({ text: has ? `${name} removed.` : `${name} added to your wallet.` })
  }

  return (
    <div className="grid gap-14">
      <div className="grid items-start gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="min-h-[22rem]">
          {isExample ? <p className="pm-label pm-example-only mb-4 text-accent">An example wallet</p> : <p className="pm-label mb-4">Your wallet · {cards.length} {cards.length === 1 ? 'card' : 'cards'}</p>}
          {/* The physical wallet (art library); each slot holds a CardObject with its own shadows off, as the surface draws them. */}
          <WalletSurface frame={1.25} material={isExample ? exampleMaterial : state.material} count={cards.length} names={cards.map((c) => c.name)} label={isExample ? 'Example wallet' : 'Your wallet'}>
            {(slot) => {
              const c = cards[slot.index]
              return c ? <Link href={`/cards/${c.slug}`} aria-label={c.name} className="pm-co-host block h-full w-full"><CardObject card={c} size="fill" tilt={false} shadow={false} /></Link> : null
            }}
          </WalletSurface>
          <WalletMaterialSwitch className="mt-5" value={isExample ? exampleMaterial : state.material} onChange={(m) => (isExample ? setExampleMaterial(m) : store.setMaterial(m))} />
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={() => setPicking(true)} className="inline-flex min-h-12 items-center rounded-full bg-fg px-6 text-[0.9375rem] font-semibold text-bg">{isExample ? 'Start your own wallet' : 'Add or remove cards'}</button>
            {!isExample && cards.length > 0 ? (
              <button type="button" className="pm-chip" onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}${shareHref(state)}`); showToast({ text: 'Share link copied.' }) }}>Copy share link</button>
            ) : null}
          </div>
        </div>
        <Reveal className="min-w-0">
          <p className="pm-label text-accent">{isExample ? 'This wallet, read' : 'Your wallet, read'}</p>
          <p className="mt-3 font-display text-g-h2 font-light text-fg">{read.headline}</p>
          <p className="mt-2 text-g-body text-fg-soft">{read.gap}</p>
          <div className="mt-6"><WalletTiles ins={ins} /></div>
          <div className="mt-6 rounded-[var(--pm-r-md)] bg-raised p-5 shadow-[inset_0_0_0_1px_rgb(var(--pm-rule))]">
            <Donut
              title="Airline programmes in reach, by alliance"
              showPercent={false}
              centre={<span className="text-[1.5rem]">{ins.programmes.airlines}</span>}
              data={ins.alliances.map((a, i) => ({ label: a.alliance, value: a.reached, note: `of ${a.total}`, tone: (['accent', 'slate', 'sage', 'amber'] as const)[i] }))}
            />
          </div>
        </Reveal>
      </div>
      {suggestions.length ? (
        <section aria-labelledby="next-h">
          <h2 id="next-h" className="font-display text-g-h2 text-accent">Next in the wallet</h2>
          <p className="mt-1 text-[0.875rem] text-fg-muted">About reach, not advice to apply. Cards reported closed to new applicants are never suggested.</p>
          <ul className="mt-6 grid gap-3 md:grid-cols-3">
            {suggestions.map((s) => {
              const c = data.card(s.card)
              return c ? (
                <li key={s.card} className="rounded-[var(--pm-r-md)] bg-raised p-5 shadow-[inset_0_0_0_1px_rgb(var(--pm-rule))]">
                  <p className="pm-label text-accent">{SUGGESTION_LABEL[s.kind]}</p>
                  <Link href={`/cards/${c.slug}`} className="pm-co-host mt-3 flex items-center gap-4">
                    <CardObject card={c} size="sm" />
                    <span className="font-display text-[1.125rem] leading-snug text-fg">{c.name}</span>
                  </Link>
                  <p className="mt-3 text-[0.875rem] text-fg-soft">{suggestionReason(data, s)}</p>
                </li>
              ) : null
            })}
          </ul>
        </section>
      ) : null}
      <p className="text-[0.8125rem] text-fg-muted">Rates checked {formatDate(RATES_CHECKED)}. Your wallet stays in this browser; nothing is sent anywhere.</p>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Your cards">
        <CardPicker cards={data.cards} banks={data.banks} selected={isExample ? [] : state.cards.map((c) => c.card)} onPick={pick} autoFocus />
      </Sheet>
    </div>
  )
}
