'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { When } from '@/lib/guide/calc'
import { EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'

export type BalanceSource = 'example' | 'wallet' | 'reader'

interface CardPageValue {
  card: string
  points: number
  setPoints: (n: number) => void
  when: When
  setWhen: (w: When) => void
  source: BalanceSource
}

const Ctx = createContext<CardPageValue | null>(null)

/**
 * The card page's one state: the balance every number on the page follows
 * and the date the rates are read at. Starts on the example balance (the
 * prerendered frame); after hydration, if this card is in the reader's
 * wallet with a balance, it follows that balance until the reader types one.
 */
export function CardPageState({ card, children }: { card: string; children: ReactNode }) {
  // The reader's own typed balance wins; else their wallet's balance for this card (after hydration); else the example.
  const [typed, setTyped] = useState<number | null>(null)
  const [when, setWhen] = useState<When>('today')
  const { state, hydrated } = useWallet()
  const saved = hydrated ? state.cards.find((c) => c.card === card)?.balance ?? null : null
  const fromWallet = saved !== null && saved > 0 ? saved : null
  const points = typed ?? fromWallet ?? EXAMPLE_POINTS
  const source: BalanceSource = typed !== null ? 'reader' : fromWallet !== null ? 'wallet' : 'example'

  const value = useMemo<CardPageValue>(() => ({ card, points, setPoints: setTyped, when, setWhen, source }), [card, points, when, source])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCardPage(): CardPageValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('useCardPage outside CardPageState')
  return v
}

/** "An example balance", "Your balance, from your wallet", or nothing once the reader types their own. */
export function balanceHint(source: BalanceSource): string {
  if (source === 'example') return 'An example balance. Type your own.'
  if (source === 'wallet') return 'Your balance, from your wallet.'
  return 'Every figure on this page follows this balance.'
}
