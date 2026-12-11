import { describe, expect, it } from 'vitest'
import { walletReach } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { cardReach, walletSummary } from './facts'
import { rowFill } from './materials'

describe('wallet facts', () => {
  it('counts where one card reaches, airlines and hotels adding up', () => {
    const r = cardReach(data, 'axis-atlas')
    expect(r.programmes).toBeGreaterThan(0)
    expect(r.airlines + r.hotels).toBe(r.programmes)
    expect(r.programmes).toBe(walletReach(data, [{ card: 'axis-atlas' }]).filter((x) => x.best).length)
  })

  it('sums up a wallet with the engine’s biggest figure', () => {
    const s = walletSummary(data, [{ card: 'hdfc-infinia', balance: 100000 }, { card: 'axis-atlas', balance: 100000 }])
    expect(s.cards).toBe(2)
    expect(s.banks).toBe(2)
    const top = Math.max(...walletReach(data, [{ card: 'hdfc-infinia', balance: 100000 }, { card: 'axis-atlas', balance: 100000 }]).map((r) => r.miles ?? 0))
    expect(s.best?.miles).toBe(top)
    expect(walletSummary(data, [{ card: 'axis-atlas' }]).best).toBeNull()
  })

  it('completes the shelf’s last row for two, three and four to a row', () => {
    expect(rowFill(0)).toEqual({ 2: 2, 3: 3, 4: 4 })
    expect(rowFill(1)).toEqual({ 2: 1, 3: 2, 4: 3 })
    expect(rowFill(4)).toEqual({ 2: 0, 3: 2, 4: 0 })
    expect(rowFill(5)).toEqual({ 2: 1, 3: 1, 4: 3 })
  })
})
