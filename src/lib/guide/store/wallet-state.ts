// The wallet's state as plain data: what it holds, how it is checked, and how
// it is written to localStorage and to a share URL. Pure: no React, no window.
// The store (wallet-store.ts) wraps this.

import type { Goal } from '../calc/wallet'

import { WALLET_MATERIAL_IDS, type WalletMaterialId } from '@/components/guide/art/wallet/materials'

/** A wallet material the art library draws (src/components/guide/art/wallet/materials.ts). */
export type WalletMaterial = WalletMaterialId

export interface WalletCard {
  card: string
  /** Points on the card; null when not entered. */
  balance: number | null
}

export interface WalletState {
  /** Schema version of this shape. */
  v: 1
  /** In the reader's order (drag or keyboard to reorder). */
  cards: WalletCard[]
  /** "today", or an announced change date (see calc/changeDates). */
  when: 'today' | string
  material: WalletMaterial
  goals: Goal[]
  /** The card in hand in the home instrument, if any. */
  active: string | null
}

export const MAX_CARDS = 12
export const MAX_GOALS = 6
export const MAX_POINTS = 1_00_00_00_000
const ISO = /^\d{4}-\d{2}-\d{2}$/

export const EMPTY_WALLET: WalletState = { v: 1, cards: [], when: 'today', material: 'tan-leather', goals: [], active: null }

function int(value: unknown, max = MAX_POINTS): number | null {
  const n = typeof value === 'string' ? Number(value) : value
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return null
  return Math.min(max, Math.floor(n))
}

function isMaterial(value: unknown): value is WalletMaterial {
  return (WALLET_MATERIAL_IDS as string[]).includes(value as string)
}

/**
 * What the wallet needs to know about the data: which card and programme
 * slugs exist. The full index (`data`) satisfies it; the store uses the light
 * `KNOWN_SLUGS` so pages with only an "Add to wallet" button skip the bundle.
 */
export type KnownSlugs = { card(slug: string): unknown; programme(slug: string): unknown }

/**
 * Turns anything (an old saved state, a hand-edited URL) into a valid state:
 * unknown cards, programmes and materials are dropped, numbers are clamped,
 * duplicates removed. Never throws.
 */
export function sanitizeWallet(raw: unknown, index: KnownSlugs): WalletState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const seen = new Set<string>()
  const cards: WalletCard[] = (Array.isArray(r.cards) ? r.cards : []).flatMap((c): WalletCard[] => {
    const slug = typeof c === 'string' ? c : c && typeof c === 'object' ? (c as WalletCard).card : null
    if (typeof slug !== 'string' || !index.card(slug) || seen.has(slug)) return []
    seen.add(slug)
    return [{ card: slug, balance: typeof c === 'object' && c !== null ? int((c as WalletCard).balance) : null }]
  }).slice(0, MAX_CARDS)
  const goals: Goal[] = (Array.isArray(r.goals) ? r.goals : []).flatMap((g): Goal[] => {
    if (!g || typeof g !== 'object') return []
    const programme = (g as Goal).programme
    const target = int((g as Goal).target)
    return typeof programme === 'string' && index.programme(programme) && target !== null && target > 0 ? [{ programme, target }] : []
  }).slice(0, MAX_GOALS)
  const when = typeof r.when === 'string' && (r.when === 'today' || ISO.test(r.when)) ? r.when : 'today'
  const active = typeof r.active === 'string' && index.card(r.active) ? r.active : null
  return { v: 1, cards, when, material: isMaterial(r.material) ? r.material : EMPTY_WALLET.material, goals, active }
}

/** Upgrades an older saved shape. Version 1 is the first; add steps here when the shape changes. */
export function migrateWallet(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw
  const v = (raw as { v?: unknown }).v
  if (v === undefined || v === 1) return raw
  return null
}

// ---------------------------------------------------------------------------
// Share URLs
// ---------------------------------------------------------------------------
// ?w=1~hdfc-infinia.150000_axis-atlas~g:singapore-krisflyer.80000~m:marble~d:2027-01-01
// Version first; then sections joined by "~": the cards ("slug" or
// "slug.balance", joined by "_"), goals ("g:" then "programme.target" joined
// by "_"), material ("m:") and date ("d:"). Only URL-safe characters, so the
// link reads plainly and survives chat apps.

export const SHARE_PARAM = 'w'
const SHARE_VERSION = '1'

export function encodeWallet(state: Pick<WalletState, 'cards' | 'goals' | 'material' | 'when'>, options: { balances?: boolean } = {}): string {
  const withBalances = options.balances ?? true
  const parts = [SHARE_VERSION]
  parts.push(state.cards.map((c) => (withBalances && c.balance !== null ? `${c.card}.${c.balance}` : c.card)).join('_'))
  if (state.goals.length) parts.push(`g:${state.goals.map((g) => `${g.programme}.${g.target}`).join('_')}`)
  if (state.material !== EMPTY_WALLET.material) parts.push(`m:${state.material}`)
  if (state.when !== 'today') parts.push(`d:${state.when}`)
  return parts.join('~')
}

/** Reads a share string; anything unreadable gives null (the caller falls back). */
export function decodeWallet(text: string | null | undefined, index: KnownSlugs): WalletState | null {
  if (!text) return null
  const [version, cardPart = '', ...rest] = text.split('~')
  if (version !== SHARE_VERSION) return null
  const pair = (s: string) => {
    const dot = s.lastIndexOf('.')
    return dot > 0 ? [s.slice(0, dot), s.slice(dot + 1)] as const : [s, null] as const
  }
  const raw: Record<string, unknown> = {
    cards: cardPart.split('_').filter(Boolean).map((s) => {
      const [card, balance] = pair(s)
      return { card, balance }
    }),
  }
  for (const section of rest) {
    if (section.startsWith('g:')) raw.goals = section.slice(2).split('_').filter(Boolean).map((s) => {
      const [programme, target] = pair(s)
      return { programme, target }
    })
    else if (section.startsWith('m:')) raw.material = section.slice(2)
    else if (section.startsWith('d:')) raw.when = section.slice(2)
  }
  return sanitizeWallet(raw, index)
}

/** "/wallet?w=..." for a share link (relative; prefix the origin when copying). */
export function shareHref(state: WalletState, path = '/wallet', options?: { balances?: boolean }): string {
  return `${path}?${SHARE_PARAM}=${encodeWallet(state, options)}`
}
