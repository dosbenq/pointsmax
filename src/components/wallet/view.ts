'use client'

// Which wallet the page shows, and what it may do with it:
//   example      no wallet of the reader's own yet (and every server render)
//   own          the reader's wallet, editable, saved in this browser
//   empty        the reader removed every card in this visit: the empty state
//   shared       a wallet from a share link (?w=), read-only
//   broken-link  a share link that could not be read
// Plus everything the sections compute from it, once.

import { useCallback, useMemo, useState } from 'react'
import {
  changeDates, nextInWallet, planGoals, readWallet, todayISO, walletInsights, walletReach,
  type GoalResult, type ProgrammeReach, type Suggestion, type WalletInsights, type WalletRead, type When,
} from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { EMPTY_WALLET, SHARE_PARAM, type WalletMaterial, type WalletState } from '@/lib/guide/store/wallet-state'
import { getWalletStore, useSharedWallet, useWallet, type WalletStore } from '@/lib/guide/store/wallet-store'
import { WALLET_MAX_CARDS } from '@/components/guide/art/wallet/geometry'
import { showToast } from '@/components/ui/Toast'
import { adoptExample, DEFAULT_EXAMPLE, exampleById, exampleState, type ExampleWallet } from './examples'

export type WalletMode = 'example' | 'own' | 'empty' | 'shared' | 'broken-link'

export interface WalletComputed {
  ins: WalletInsights
  read: WalletRead
  suggestions: Suggestion[]
  goals: GoalResult[]
  /** Announced change dates for the wallet's cards (for the today / after switch). */
  dates: string[]
  /** The "when" in force: the state's, when it is one of `dates`. */
  when: When
  /** Reach per programme at `when` (the "what your points become" section). */
  reach: ProgrammeReach[]
  hasBalances: boolean
}

export interface WalletView extends WalletComputed {
  mode: WalletMode
  hydrated: boolean
  /** ISO date: the build date before hydration, the reader's after. */
  today: string
  state: WalletState
  example: ExampleWallet
  /** Own wallet (or empty): cards, balances, order and goals can change. */
  editable: boolean
  store: WalletStore
  setExample(id: string): void
  setMaterial(m: WalletMaterial): void
  setWhen(w: When): void
  /** Start the reader's own wallet: with these cards (none: an empty wallet), from the current material. */
  startOwn(cards?: string[]): void
  /** "Start from this example": its cards, without the example balances. */
  adoptExample(): void
  /** Copy a shared wallet's cards, goals and material into the reader's own (balances stay the sharer's). */
  adoptShared(): void
  /** Leave the shared view or the empty state for the example. */
  showExample(): void
  /** Add a card to the reader's wallet, starting it if needed. Returns false when the wallet is full. */
  addCard(slug: string): boolean
}

export function computeWallet(state: WalletState, today: string): WalletComputed {
  const ins = walletInsights(data, state.cards, { today })
  const dates = changeDates(data, state.cards.map((c) => c.card))
  const when: When = state.when !== 'today' && dates.includes(state.when) ? state.when : 'today'
  return {
    ins,
    read: readWallet(data, ins),
    suggestions: nextInWallet(ins.gaps),
    goals: planGoals(data, state.cards, state.goals),
    dates,
    when,
    reach: when === 'today' ? ins.reach : walletReach(data, state.cards, when),
    hasBalances: state.cards.some((c) => typeof c.balance === 'number' && c.balance > 0),
  }
}

export function useWalletView(buildDate: string): WalletView {
  const { state: own, store, hydrated } = useWallet()
  const shared = useSharedWallet()
  const [exampleId, setExampleId] = useState(DEFAULT_EXAMPLE.id)
  const [local, setLocal] = useState<{ material?: WalletMaterial; when?: When }>({})
  const [started, setStarted] = useState(false)
  const [leftShared, setLeftShared] = useState(false)
  const example = exampleById(exampleId)

  const hasOwn = own.cards.length > 0 || own.goals.length > 0
  // Once the reader has a wallet in this visit, emptying it shows the empty state, not the example.
  if (hydrated && hasOwn && !started) setStarted(true)

  const linkParam = hydrated && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has(SHARE_PARAM)
  let mode: WalletMode = 'example'
  if (hydrated) {
    if (linkParam && !leftShared) mode = shared && shared.cards.length > 0 ? 'shared' : 'broken-link'
    else if (hasOwn) mode = 'own'
    else if (started) mode = 'empty'
  }

  const state: WalletState = useMemo(() => {
    if (mode === 'shared' && shared) return { ...shared, material: local.material ?? shared.material, when: local.when ?? shared.when }
    if (mode === 'own' || mode === 'empty') return own
    return exampleState(example, local)
  }, [mode, shared, own, example, local])

  const today = hydrated ? todayISO() : buildDate
  const computed = useMemo(() => computeWallet(state, today), [state, today])
  const editable = mode === 'own' || mode === 'empty'

  const leaveLink = useCallback(() => {
    setLeftShared(true)
    const url = new URL(window.location.href)
    url.searchParams.delete(SHARE_PARAM)
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }, [])

  const startOwn = useCallback((cards: string[] = []) => {
    const material = state.material
    store.set({ ...EMPTY_WALLET, material, cards: cards.map((card) => ({ card, balance: null })) })
    setStarted(true)
    setLocal({})
    if (mode === 'shared' || mode === 'broken-link') leaveLink()
  }, [store, state.material, mode, leaveLink])

  const view: WalletView = {
    ...computed,
    mode,
    hydrated,
    today,
    state,
    example,
    editable,
    store,
    setExample: (id) => {
      setExampleId(id)
      setLocal({})
    },
    setMaterial: (m) => (editable ? store.setMaterial(m) : setLocal((l) => ({ ...l, material: m }))),
    setWhen: (w) => (editable ? store.setWhen(w) : setLocal((l) => ({ ...l, when: w }))),
    startOwn,
    adoptExample: () => {
      store.set(adoptExample(example, state.material))
      setStarted(true)
      setLocal({})
      showToast({ text: `Your wallet now holds the ${example.cards.length} example cards. Add a balance to each to see what they become.`, action: { label: 'Undo', onClick: () => store.set(EMPTY_WALLET) } })
    },
    adoptShared: () => {
      if (!shared) return
      const before = store.getState()
      store.set({ ...shared, cards: shared.cards.map((c) => ({ card: c.card, balance: null })), active: null, when: 'today' })
      setStarted(true)
      setLocal({})
      leaveLink()
      showToast({ text: 'These cards are now in your wallet. Add your own balances to see what they become.', action: { label: 'Undo', onClick: () => store.set(before) } })
    },
    showExample: () => {
      setStarted(false)
      setLocal({})
      if (mode === 'shared' || mode === 'broken-link') leaveLink()
    },
    addCard: (slug) => {
      if (!editable) {
        startOwn([slug])
        return true
      }
      const s = getWalletStore().getState()
      if (s.cards.some((c) => c.card === slug)) return true
      if (s.cards.length >= WALLET_MAX_CARDS) {
        showToast({ text: `A wallet holds up to ${WALLET_MAX_CARDS} cards. Remove one to add another.` })
        return false
      }
      store.addCard(slug)
      return true
    },
  }
  return view
}
