// The wallet's state as plain data: what it holds, how it is checked, and how
// it is written to localStorage and to a share URL. Pure: no React, no window.
// The store (wallet-store.ts) wraps this.

export interface WalletCard {
  card: string
  /** Points on the card; null when not entered. */
  balance: number | null
}

export interface WalletState {
  /** Schema version of this shape. */
  v: 1
  /** In the order the reader added them. */
  cards: WalletCard[]
  /** "today", or an announced change date (see calc/changeDates). */
  when: 'today' | string
}

export const MAX_CARDS = 12
export const MAX_POINTS = 1_00_00_00_000
const ISO = /^\d{4}-\d{2}-\d{2}$/

export const EMPTY_WALLET: WalletState = { v: 1, cards: [], when: 'today' }

function int(value: unknown, max = MAX_POINTS): number | null {
  const n = typeof value === 'string' ? Number(value) : value
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return null
  return Math.min(max, Math.floor(n))
}

/**
 * What the wallet needs to know about the data: which card slugs exist. The
 * full index (`data`) satisfies it; the store uses the light `KNOWN_SLUGS` so
 * pages with only an "Add to wallet" button skip the bundle.
 */
export type KnownSlugs = { card(slug: string): unknown }

/**
 * Turns anything (an older saved state, a hand-edited URL) into a valid
 * state: unknown cards are dropped, numbers clamped, duplicates removed, and
 * fields this version no longer uses (goals, material) ignored. Never throws.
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
  const when = typeof r.when === 'string' && (r.when === 'today' || ISO.test(r.when)) ? r.when : 'today'
  return { v: 1, cards, when }
}

/** Upgrades an older saved shape. Version 1 is the only one; add steps here when the shape changes. */
export function migrateWallet(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw
  const v = (raw as { v?: unknown }).v
  if (v === undefined || v === 1) return raw
  return null
}

// ---------------------------------------------------------------------------
// Share URLs
// ---------------------------------------------------------------------------
// /wallet?w=1~hdfc-infinia.150000_axis-atlas~d:2027-01-01 (links made before
// v5 point at /?w=...; the home page forwards them to /wallet with the query intact)
// Version first; then sections joined by "~": the cards ("slug" or
// "slug.balance", joined by "_") and the date ("d:"). Only URL-safe
// characters, so the link reads plainly and survives chat apps. Links made by
// earlier versions may also carry goals ("g:") and a material ("m:"): they
// are read and ignored.

export const SHARE_PARAM = 'w'
const SHARE_VERSION = '1'

export function encodeWallet(state: Pick<WalletState, 'cards' | 'when'>, options: { balances?: boolean } = {}): string {
  const withBalances = options.balances ?? true
  const parts = [SHARE_VERSION]
  parts.push(state.cards.map((c) => (withBalances && c.balance !== null ? `${c.card}.${c.balance}` : c.card)).join('_'))
  if (state.when !== 'today') parts.push(`d:${state.when}`)
  return parts.join('~')
}

/** Reads a share string; anything unreadable gives null (the caller falls back). */
export function decodeWallet(text: string | null | undefined, index: KnownSlugs): WalletState | null {
  if (!text) return null
  const [version, cardPart = '', ...rest] = text.split('~')
  if (version !== SHARE_VERSION) return null
  const raw: Record<string, unknown> = {
    cards: cardPart.split('_').filter(Boolean).map((s) => {
      const dot = s.lastIndexOf('.')
      return dot > 0 ? { card: s.slice(0, dot), balance: s.slice(dot + 1) } : { card: s, balance: null }
    }),
  }
  for (const section of rest) if (section.startsWith('d:')) raw.when = section.slice(2)
  return sanitizeWallet(raw, index)
}

/** "/wallet?w=..." for a share link (relative; prefix the origin when copying). */
export function shareHref(state: WalletState, options?: { balances?: boolean }): string {
  return `/wallet?${SHARE_PARAM}=${encodeWallet(state, options)}`
}
