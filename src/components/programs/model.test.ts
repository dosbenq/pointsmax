import { describe, expect, it } from 'vitest'
import { walletIn } from '@/lib/guide/calc'
import { fixture as ix } from '@/lib/guide/calc/fixture'
import { walletLine } from './model'

describe('walletLine()', () => {
  it('says nothing when the wallet does not reach the programme', () => {
    expect(walletLine(ix, null, 'miles')).toEqual({ text: null, miles: null })
  })
  it('names the cards that send points and the miles they make', () => {
    const line = walletLine(ix, walletIn(ix, [{ card: 'atlas', balance: 100_000 }, { card: 'infinia', balance: 50_000 }], 'aeroplan'), 'miles')
    expect(line.miles).toBe(110_000)
    expect(line.text).toMatch(/make 1,10,000 miles here/)
  })
  it('asks for points when the wallet has none entered', () => {
    const line = walletLine(ix, walletIn(ix, [{ card: 'atlas' }], 'aeroplan'), 'miles')
    expect(line.miles).toBeNull()
    expect(line.text).toMatch(/Add its points/)
  })
})
