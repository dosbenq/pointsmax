import { act, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { data } from '../client-data'
import { decodeWallet, EMPTY_WALLET, encodeWallet, migrateWallet, sanitizeWallet, shareHref, type WalletState } from './wallet-state'
import { createWalletStore, loadWallet, readSharedWallet, STORAGE_KEY, useWallet, type StorageLike } from './wallet-store'

function memory(initial: Record<string, string> = {}): StorageLike & { items: Record<string, string> } {
  const items = { ...initial }
  return { items, getItem: (k) => items[k] ?? null, setItem: (k, v) => { items[k] = v } }
}

const full: WalletState = {
  v: 1,
  cards: [{ card: 'hdfc-infinia', balance: 150000 }, { card: 'axis-atlas', balance: null }],
  when: '2027-01-01',
}

describe('wallet state', () => {
  it('round-trips through a share string', () => {
    const text = encodeWallet(full)
    expect(text).toBe('1~hdfc-infinia.150000_axis-atlas~d:2027-01-01')
    expect(decodeWallet(text, data)).toEqual(full)
    expect(encodeWallet(full, { balances: false })).toBe('1~hdfc-infinia_axis-atlas~d:2027-01-01')
    expect(shareHref(full)).toBe('/wallet?w=1~hdfc-infinia.150000_axis-atlas~d:2027-01-01')
    expect(encodeWallet(EMPTY_WALLET)).toBe('1~')
  })

  it('reads links made by earlier versions, ignoring their goals and material', () => {
    const old = '1~hdfc-infinia.150000_axis-atlas~g:singapore-krisflyer.80000~m:marble-stand~d:2027-01-01'
    expect(decodeWallet(old, data)).toEqual(full)
    expect(readSharedWallet(`?w=${old}`)).toEqual(full)
    // A v2 saved wallet in localStorage keeps its cards and date; the rest is dropped.
    expect(sanitizeWallet({ v: 1, cards: full.cards, when: 'today', material: 'tan-leather', goals: [{ programme: 'singapore-krisflyer', target: 1 }], active: 'axis-atlas' }, data))
      .toEqual({ v: 1, cards: full.cards, when: 'today' })
  })

  it('ignores what it cannot read', () => {
    expect(decodeWallet('2~hdfc-infinia', data)).toBeNull()
    expect(decodeWallet('', data)).toBeNull()
    const odd = decodeWallet('1~nope_hdfc-infinia.-5_hdfc-infinia.7_axis-atlas.abc~g:nowhere.5_singapore-krisflyer.0~m:velvet~d:soon', data)
    expect(odd).toEqual({ ...EMPTY_WALLET, cards: [{ card: 'hdfc-infinia', balance: null }, { card: 'axis-atlas', balance: null }] })
    expect(readSharedWallet('?w=1~axis-atlas')?.cards).toEqual([{ card: 'axis-atlas', balance: null }])
    expect(readSharedWallet('?x=1')).toBeNull()
  })

  it('sanitises anything', () => {
    for (const junk of [null, 3, 'x', [], { cards: 'no' }, { cards: [null, 4, { card: 5 }] }]) expect(sanitizeWallet(junk, data)).toEqual(EMPTY_WALLET)
    expect(sanitizeWallet({ cards: ['axis-atlas'] }, data).cards).toEqual([{ card: 'axis-atlas', balance: null }])
    expect(sanitizeWallet({ cards: [{ card: 'axis-atlas', balance: 1e15 }] }, data).cards[0].balance).toBe(1_00_00_00_000)
    expect(migrateWallet({ v: 9 })).toBeNull()
  })
})

describe('wallet store', () => {
  it('persists, and survives broken or missing storage', () => {
    const storage = memory()
    const store = createWalletStore(storage)
    store.addCard('axis-atlas', 50000.7)
    store.addCard('axis-atlas')
    store.addCard('not-a-card')
    expect(store.getState().cards).toEqual([{ card: 'axis-atlas', balance: 50000 }])
    expect(JSON.parse(storage.items[STORAGE_KEY]).cards).toHaveLength(1)
    expect(loadWallet(storage).cards).toHaveLength(1)
    expect(loadWallet(memory({ [STORAGE_KEY]: '{not json' }))).toEqual(EMPTY_WALLET)
    expect(loadWallet(null)).toEqual(EMPTY_WALLET)
    const throwing: StorageLike = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('full') } }
    const s2 = createWalletStore(throwing)
    s2.addCard('hdfc-infinia')
    expect(s2.getState().cards).toHaveLength(1)
  })

  it('edits cards, balances and the date', () => {
    const store = createWalletStore(memory())
    let calls = 0
    store.subscribe(() => calls++)
    store.addCard('hdfc-infinia')
    store.addCard('axis-atlas')
    store.addCard('sbi-card-miles-elite')
    expect(store.getState().cards.map((c) => c.card)).toEqual(['hdfc-infinia', 'axis-atlas', 'sbi-card-miles-elite'])
    store.setBalance('axis-atlas', 30000)
    expect(store.getState().cards[1]).toEqual({ card: 'axis-atlas', balance: 30000 })
    store.setBalance('axis-atlas', null)
    expect(store.getState().cards[1].balance).toBeNull()
    store.removeCard('axis-atlas')
    expect(store.getState().cards.map((c) => c.card)).toEqual(['hdfc-infinia', 'sbi-card-miles-elite'])
    store.setWhen('2027-01-01')
    expect(store.getState().when).toBe('2027-01-01')
    const before = calls
    store.setWhen('2027-01-01')
    expect(calls).toBe(before)
    store.reset()
    expect(store.getState()).toEqual(EMPTY_WALLET)
  })
})

function Probe() {
  const { state, hydrated } = useWallet()
  return <p data-testid="probe">{hydrated ? 'hydrated' : 'server'}:{state.cards.length}</p>
}

describe('useWallet()', () => {
  it('renders the empty wallet on the server, then the saved one', async () => {
    expect(renderToString(<Probe />)).toContain('server<!-- -->:<!-- -->0')
    render(<Probe />)
    expect(screen.getByTestId('probe').textContent).toBe('hydrated:0')
    const { getWalletStore } = await import('./wallet-store')
    act(() => getWalletStore().addCard('axis-atlas'))
    expect(screen.getByTestId('probe').textContent).toBe('hydrated:1')
  })
})
