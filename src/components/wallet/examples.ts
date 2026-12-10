// The example wallets shown to a reader who has not started their own. Real
// cards, each with the neutral example balance (EXAMPLE_POINTS, always
// labelled as an example), and one example goal. Every figure the page shows
// for them is computed by the engine, through the same components as a
// reader's own wallet.
//
// Chosen so the examples between them show everything the page can say:
// the first (HDFC, Axis and Kotak) is a rich wallet, three banks and most
// programmes, with announced changes coming, and suggestions that reach a
// programme and lift a cap; the second (a starter pair) has room to grow, so
// all three kinds of suggestion appear, an alliance among them; the third is
// the foundation's broad wallet that reaches every programme.

import type { Goal } from '@/lib/guide/calc'
import { EXAMPLE_POINTS, EXAMPLE_WALLET } from '@/lib/guide/client-data'
import type { WalletMaterial, WalletState } from '@/lib/guide/store/wallet-state'

export interface ExampleWallet {
  id: string
  /** Short name for the example chooser. */
  name: string
  cards: string[]
  material: WalletMaterial
  /** Example goals; the target is the example balance, so no figure is typed here. */
  goals: Goal[]
}

export const EXAMPLES: ExampleWallet[] = [
  {
    id: 'three-banks',
    name: 'HDFC, Axis and Kotak, a change coming',
    cards: ['hdfc-infinia', 'axis-magnus', 'kotak-air-plus'],
    material: 'tan-leather',
    goals: [{ programme: 'singapore-krisflyer', target: EXAMPLE_POINTS }],
  },
  {
    id: 'starter-pair',
    name: 'A starter pair, room to grow',
    cards: ['amex-india-platinum-travel', 'hdfc-diners-premium'],
    material: 'walnut-tray',
    goals: [{ programme: 'qatar-privilege-club', target: EXAMPLE_POINTS }],
  },
  {
    id: 'four-banks',
    name: 'Four banks, every programme',
    cards: [...EXAMPLE_WALLET],
    material: 'black-saffiano',
    goals: [{ programme: 'air-canada-aeroplan', target: EXAMPLE_POINTS }],
  },
]

export const DEFAULT_EXAMPLE = EXAMPLES[0]

export function exampleById(id: string | null | undefined): ExampleWallet {
  return EXAMPLES.find((e) => e.id === id) ?? DEFAULT_EXAMPLE
}

/** The example as a wallet state: each card holds the example balance. */
export function exampleState(example: ExampleWallet, overrides: Partial<Pick<WalletState, 'material' | 'when'>> = {}): WalletState {
  return {
    v: 1,
    cards: example.cards.map((card) => ({ card, balance: EXAMPLE_POINTS })),
    when: overrides.when ?? 'today',
    material: overrides.material ?? example.material,
    goals: example.goals,
    active: null,
  }
}

/** "Start from this example": the cards and material, without the example balances or goals (they are not the reader's). */
export function adoptExample(example: ExampleWallet, material: WalletMaterial): WalletState {
  return { v: 1, cards: example.cards.map((card) => ({ card, balance: null })), when: 'today', material, goals: [], active: null }
}
