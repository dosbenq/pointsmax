// ============================================================
// PointsMax — Database Types
// Mirror of the PostgreSQL schema for TypeScript type safety
// ============================================================


export type ProgramType =
  | 'transferable_points'
  | 'airline_miles'
  | 'hotel_points'
  | 'cashback'

export type SubscriptionTier = 'free' | 'premium'

// ─────────────────────────────────────────────
// RAW TABLE ROWS (match DB columns exactly)
// ─────────────────────────────────────────────

export interface Program {
  id: string
  name: string
  short_name: string
  slug: string
  type: ProgramType
  geography: string
  issuer: string | null
  logo_url: string | null
  color_hex: string
  is_active: boolean
  display_order: number
  created_at: string
  updated_at: string
}

export interface TransferPartner {
  id: string
  from_program_id: string
  to_program_id: string
  ratio_from: number         // e.g. 250 (send 250 points)
  ratio_to: number           // e.g. 200 (receive 200 miles)
  min_transfer: number
  transfer_increment: number
  transfer_time_min_hrs: number
  transfer_time_max_hrs: number
  is_instant: boolean
  is_active: boolean
  notes: string | null
  created_at: string
  updated_at: string
}

export interface TransferBonus {
  id: string
  transfer_partner_id: string
  // Present on table rows used by alert cron idempotency tracking.
  alerted_at: string | null
  // Present on joined payloads/views used by admin and display surfaces.
  from_program_id?: string
  to_program_id?: string
  bonus_pct: number          // e.g. 30 = 30% extra miles
  start_date: string
  end_date: string
  source_url: string | null
  is_verified: boolean
  notes: string | null
  created_at: string
  auto_detected?: boolean    // Added in migration 019
  verified?: boolean         // Added in migration 019 (duplicate of is_verified)
  active?: boolean           // Added in migration 019
}

export interface User {
  id: string
  email: string
  tier: SubscriptionTier
  stripe_customer_id: string | null
  created_at: string
  auth_id?: string          // Added in migration 002
  last_seen_at?: string     // Added in migration 046
}

export interface UserBalance {
  id: string
  user_id: string
  program_id: string
  balance: number
  updated_at: string
}

export interface AlertSubscription {
  id: string
  email: string
  user_id: string | null
  program_ids: string[]
  is_active: boolean
  created_at: string
}

// ─────────────────────────────────────────────
// CARDS
// ─────────────────────────────────────────────

export type SpendCategory =
  | 'dining'
  | 'groceries'
  | 'travel'
  | 'gas'
  | 'shopping'
  | 'streaming'
  | 'other'

export interface Card {
  id: string
  name: string
  issuer: string
  image_url: string | null
  annual_fee_usd: number
  currency: string
  earn_unit: string
  geography: string
  signup_bonus_pts: number
  signup_bonus_spend: number
  program_id: string
  apply_url: string | null
  is_active: boolean
  display_order: number
  created_at: string
  earning_rates?: string | null
  top_perks?: string | null
  community_sentiment?: string | null
  ideal_for?: string | null
  recent_changes?: string | null
  expert_summary?: string | null
  sources?: string | null
  welcome_benefit?: string | null
}
