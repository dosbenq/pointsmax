'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSearch } from '@/lib/hooks/use-search'
import { todayHere } from '@/lib/money/dates'
import type { MoneyState } from '@/lib/money/money-state'
import { useMoney } from '@/lib/money/money-store'
import { ownFigures, type OwnFigures } from '@/lib/money/plan/own-figures'

/** The visitor's own money, or the example's when the address asks for it, as figures to start from. */
export function usePlanMoney(): { today: string; example: boolean; own: OwnFigures | null; change(next: (s: MoneyState) => MoneyState): boolean } {
  const { state, store } = useMoney()
  const [today] = useState(() => todayHere())
  const example = new URLSearchParams(useSearch()).has('example')
  const [made, setMade] = useState<MoneyState | null>(null)
  useEffect(() => {
    if (!example || made) return
    let here = true
    void import('@/lib/money/example').then((m) => { if (here) setMade(m.exampleMoney(today)) })
    return () => { here = false }
  }, [example, made, today])
  const shown = example ? made : state
  const own = useMemo(() => (shown ? ownFigures(shown) : null), [shown])
  return { today, example, own, change: (next) => (example ? true : store.set(next)) }
}
