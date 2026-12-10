import { describe, expect, it } from 'vitest'
import { exactTimeNote, timePill } from './labels'

describe('exactTimeNote()', () => {
  it('drops the exact time when it only repeats the pill', () => {
    expect(timePill('Up to 21 days')?.text).toBe('Can take up to 21 days')
    expect(exactTimeNote('Up to 21 days')).toBeNull()
  })

  it('keeps it when it adds something', () => {
    expect(exactTimeNote('Up to 10 working days')).toBe('Up to 10 working days')
    expect(exactTimeNote('Up to 1 working day')).toBe('Up to 1 working day')
  })

  it('returns the text when there is no pill, and nothing without text', () => {
    expect(exactTimeNote(null)).toBeNull()
    expect(exactTimeNote('Varies by partner')).toBe('Varies by partner')
  })
})
