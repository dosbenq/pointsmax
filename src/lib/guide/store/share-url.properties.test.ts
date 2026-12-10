// Share URLs: round trips for generated wallets, and hostile input that must
// never throw, never leak an unknown slug and never produce an invalid state.
import { describe, expect, it } from 'vitest'
import { data } from '../client-data'
import { WALLET_MATERIAL_IDS } from '@/components/guide/art/wallet/materials'
import { KNOWN_SLUGS } from './known-slugs'
import { decodeWallet, EMPTY_WALLET, encodeWallet, MAX_CARDS, MAX_GOALS, MAX_POINTS, sanitizeWallet, shareHref, type WalletState } from './wallet-state'
import { readSharedWallet } from './wallet-store'

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const rand = rng(424242)
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]

function randomWallet(): WalletState {
  const cards = [...new Set(Array.from({ length: Math.floor(rand() * 7) }, () => pick(data.cards).slug))]
  const goals = Array.from({ length: Math.floor(rand() * 4) }, () => ({ programme: pick(data.programmes).slug, target: 1 + Math.floor(rand() * 500000) }))
  return sanitizeWallet({
    v: 1,
    cards: cards.map((card) => ({ card, balance: rand() < 0.4 ? null : Math.floor(rand() * 3_000_000) })),
    goals,
    material: pick(WALLET_MATERIAL_IDS),
    when: rand() < 0.5 ? 'today' : '2027-01-01',
    active: null,
  }, data)
}

function isValid(w: WalletState) {
  expect(w.v).toBe(1)
  expect(w.cards.length).toBeLessThanOrEqual(MAX_CARDS)
  expect(w.goals.length).toBeLessThanOrEqual(MAX_GOALS)
  expect(new Set(w.cards.map((c) => c.card)).size).toBe(w.cards.length)
  for (const c of w.cards) {
    expect(data.card(c.card)).toBeDefined()
    if (c.balance !== null) expect(Number.isInteger(c.balance) && c.balance >= 0 && c.balance <= MAX_POINTS).toBe(true)
  }
  for (const g of w.goals) {
    expect(data.programme(g.programme)).toBeDefined()
    expect(Number.isInteger(g.target) && g.target > 0).toBe(true)
  }
  expect((WALLET_MATERIAL_IDS as readonly string[]).includes(w.material)).toBe(true)
  expect(w.when === 'today' || /^\d{4}-\d{2}-\d{2}$/.test(w.when)).toBe(true)
}

describe('share URL round trip', () => {
  it('decode(encode(w)) is w for generated wallets, checked against the light slug list and the full data alike', () => {
    for (let i = 0; i < 300; i++) {
      const w = randomWallet()
      const text = encodeWallet(w)
      expect(text).toMatch(/^[A-Za-z0-9~_.:-]*$/)
      expect(decodeWallet(text, KNOWN_SLUGS)).toEqual(w)
      expect(decodeWallet(text, data)).toEqual(w)
      // Without balances, everything else survives and every balance is empty.
      const bare = decodeWallet(encodeWallet(w, { balances: false }), KNOWN_SLUGS)!
      expect(bare.cards.map((c) => c.card)).toEqual(w.cards.map((c) => c.card))
      expect(bare.cards.every((c) => c.balance === null)).toBe(true)
      expect(readSharedWallet(new URL(shareHref(w), 'https://x.test').search)).toEqual(w)
    }
  })
})

describe('hostile share strings', () => {
  const hostile = [
    '1~<script>alert(1)</script>',
    '1~hdfc-infinia.1e309',
    '1~hdfc-infinia.-0_axis-atlas.NaN_axis-atlas.Infinity',
    '1~__proto___constructor.prototype~g:__proto__.1',
    `1~${'axis-atlas_'.repeat(5000)}`,
    `1~${data.cards.map((c) => c.slug).join('_')}~g:${data.programmes.map((p) => `${p.slug}.1000`).join('_')}`,
    '1~~~~~~~',
    '1~hdfc-infinia~d:2027-13-45~m:../../etc/passwd',
    '1~hdfc-infinia~d:javascript:alert(1)',
    '1~%00%ff%fe~g:%E2%80%AE.5',
    '1~hdfc-infinia.'.padEnd(10000, '9'),
  ]

  it('never throws and always gives a valid wallet or nothing', () => {
    for (const text of hostile) {
      const w = decodeWallet(text, KNOWN_SLUGS)
      if (w) isValid(w)
    }
    for (let i = 0; i < 500; i++) {
      const len = Math.floor(rand() * 200)
      const text = '1~' + Array.from({ length: len }, () => String.fromCharCode(Math.floor(rand() * 0x2fff))).join('')
      const w = decodeWallet(text, KNOWN_SLUGS)
      if (w) isValid(w)
    }
  })

  it('caps the number of cards and goals', () => {
    const w = decodeWallet(hostile[5], KNOWN_SLUGS)!
    expect(w.cards).toHaveLength(MAX_CARDS)
    expect(w.goals).toHaveLength(MAX_GOALS)
  })

  it('does not let a prototype key through', () => {
    const w = decodeWallet(hostile[3], KNOWN_SLUGS)
    expect(w).toEqual(EMPTY_WALLET)
    expect(({} as Record<string, unknown>).prototype).toBeUndefined()
  })

  it('reads ?w= from any query string, and nothing from a broken one', () => {
    expect(readSharedWallet('?w=1~axis-atlas&utm_source=x')?.cards).toEqual([{ card: 'axis-atlas', balance: null }])
    expect(readSharedWallet('?w=%E0%A4%A')).toBeNull()
    expect(readSharedWallet('')).toBeNull()
  })
})
