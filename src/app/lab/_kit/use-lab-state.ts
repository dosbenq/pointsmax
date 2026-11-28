'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import type { LiveSeatState } from '@/lib/live-seats'
import { EXAMPLE_BONUS, exampleSeatStates } from './examples'
import { SCENARIOS, type Scenario, type ScenarioId } from './scenarios'
import type { Trip, TransferOption, WalletEntry } from './types'

export type LabView = 'empty' | 'loading' | 'results' | 'error'
export type SeatKey = 'not_checked' | 'checking' | 'found_you' | 'found_shared' | 'none_found' | 'failed'

export type LabState = {
  scenario: Scenario
  view: LabView
  seatKey: SeatKey
  bonus: boolean
  /** Real results for the scenario (null until loaded or when not in the results view). */
  options: TransferOption[] | null
  /** Seat state for a program: the chosen example on the first card, not_checked elsewhere. */
  seatFor: (programId: string) => LiveSeatState
  /** True when the first card's seat or bonus shows example values. */
  isExample: (programId: string) => boolean
}

/** Fetch real transfer options, as the product does. */
export async function fetchTransferOptions(region: 'us' | 'in', wallet: WalletEntry[], trip: Trip): Promise<TransferOption[]> {
  const res = await fetch('/api/transfer-options', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ region: region.toUpperCase(), balances: wallet, trip }),
  })
  if (!res.ok) throw new Error(`transfer-options ${res.status}`)
  return ((await res.json()) as { options: TransferOption[] }).options
}

/**
 * Drives a design preview from the URL:
 *   ?scenario=many|one|none|india  &view=empty|loading|results|error
 *   &seat=not_checked|checking|found_you|found_shared|none_found|failed  &bonus=1
 * Designs may also run the real search themselves; this is for showing every state.
 */
export function useLabState(): LabState {
  const params = useSearchParams()
  const scenario = SCENARIOS[(params.get('scenario') as ScenarioId) ?? 'many'] ?? SCENARIOS.many
  const view = (['empty', 'loading', 'results', 'error'].includes(params.get('view') ?? '') ? params.get('view') : 'empty') as LabView
  const seatKey = (params.get('seat') as SeatKey) ?? 'not_checked'
  const bonus = params.get('bonus') === '1'

  const [options, setOptions] = useState<TransferOption[] | null>(null)
  useEffect(() => {
    if (view !== 'results') return
    let cancelled = false
    fetchTransferOptions(scenario.region, scenario.wallet, scenario.trip)
      .then((result) => { if (!cancelled) setOptions(result) })
      .catch(() => { if (!cancelled) setOptions([]) })
    return () => { cancelled = true }
  }, [view, scenario])

  const withBonus = useMemo(() => {
    if (!options || !bonus || options.length === 0) return options
    const [first, ...rest] = options
    // Derived from the trip date (itself ~60 days out) so render stays pure.
    const ends = new Date(Date.parse(`${scenario.trip.date}T00:00:00Z`) - (60 - EXAMPLE_BONUS.days_left) * 86_400_000).toISOString().slice(0, 10)
    const paths = first.paths.map((p, i) =>
      i === 0 && !p.bonus_pct ? { ...p, bonus_pct: EXAMPLE_BONUS.bonus_pct, bonus_ends: ends, miles: Math.floor(p.miles * (1 + EXAMPLE_BONUS.bonus_pct / 100)) } : p,
    )
    const boosted = { ...first, paths, miles_available: first.miles_held + paths.reduce((s, p) => s + p.miles, 0) }
    return [boosted, ...rest]
  }, [options, bonus, scenario])

  const seats = useMemo(() => exampleSeatStates(scenario.trip.date), [scenario])
  const firstId = withBonus?.[0]?.program_id

  return {
    scenario,
    view,
    seatKey,
    bonus,
    options: view === 'results' ? withBonus : null,
    seatFor: (programId) => (programId === firstId ? seats[seatKey] ?? seats.not_checked : { status: 'not_checked' }),
    isExample: (programId) => programId === firstId && (bonus || (seatKey !== 'not_checked' && seatKey !== 'checking')),
  }
}
