// Real wallets and trips used to show each design with real results from
// /api/transfer-options. Program ids come from src/data/catalog/programs.json.
import type { Trip, WalletEntry } from './types'

export type ScenarioId = 'many' | 'one' | 'none' | 'india'

export type Scenario = { id: ScenarioId; label: string; region: 'us' | 'in'; wallet: WalletEntry[]; trip: Trip }

const in60Days = () => new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10)

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  many: {
    id: 'many',
    label: 'Chase + Amex, JFK to LHR (many airlines)',
    region: 'us',
    wallet: [
      { program_id: '11111111-0001-0001-0001-000000000001', amount: 120_000 }, // Chase Ultimate Rewards
      { program_id: '11111111-0001-0001-0001-000000000002', amount: 80_000 }, // Amex Membership Rewards
    ],
    trip: { origin: 'JFK', destination: 'LHR', date: in60Days(), cabin: 'business', passengers: 1 },
  },
  one: {
    id: 'one',
    label: 'United miles only, SFO to NRT (one airline)',
    region: 'us',
    wallet: [{ program_id: '22222222-0002-0002-0002-000000000001', amount: 60_000 }], // United MileagePlus
    trip: { origin: 'SFO', destination: 'NRT', date: in60Days(), cabin: 'economy', passengers: 2 },
  },
  none: {
    id: 'none',
    label: 'Discover Miles only (no airline reachable)',
    region: 'us',
    wallet: [{ program_id: '11111111-0001-0001-0001-000000000008', amount: 50_000 }], // Discover Miles
    trip: { origin: 'LAX', destination: 'HNL', date: in60Days(), cabin: 'economy', passengers: 1 },
  },
  india: {
    id: 'india',
    label: 'HDFC, DEL to LHR (India)',
    region: 'in',
    wallet: [{ program_id: '11111111-0001-0001-0001-000000000101', amount: 200_000 }], // HDFC Millennia
    trip: { origin: 'DEL', destination: 'LHR', date: in60Days(), cabin: 'business', passengers: 1 },
  },
}
