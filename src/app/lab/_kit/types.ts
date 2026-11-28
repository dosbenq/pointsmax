// Shapes returned by POST /api/transfer-options (see src/app/api/transfer-options/route.ts).

export type TransferPath = {
  from_program_id: string
  from_program_name: string
  points: number
  ratio_from: number
  ratio_to: number
  transfer_time_max_hrs: number | null
  is_instant: boolean
  bonus_pct: number | null
  bonus_ends: string | null
  miles: number
}

export type TransferOption = {
  program_id: string
  program_slug: string
  program_name: string
  color_hex: string | null
  miles_held: number
  paths: TransferPath[]
  miles_available: number
  airline_search: { url: string; label: string; note?: string } | null
}

export type Cabin = 'economy' | 'premium_economy' | 'business' | 'first'

export type Trip = { origin: string; destination: string; date: string; cabin: Cabin; passengers: number }

export type WalletEntry = { program_id: string; amount: number }

export type LabProgram = { id: string; slug: string; name: string; short_name: string; color_hex: string | null; kind: 'bank' | 'airline' }
