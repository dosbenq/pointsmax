import { describe, expect, it } from 'vitest'
import { seenAgo } from './live-seats'

describe('seenAgo', () => {
  const now = Date.parse('2026-11-28T12:00:00Z')

  it('describes how long ago a result was seen', () => {
    expect(seenAgo('2026-11-28T11:59:45Z', now)).toBe('just now')
    expect(seenAgo('2026-11-28T11:56:00Z', now)).toBe('4 min ago')
    expect(seenAgo('2026-11-28T09:00:00Z', now)).toBe('3 h ago')
    expect(seenAgo('2026-11-26T12:00:00Z', now)).toBe('2 days ago')
  })

  it('never shows a time in the future', () => {
    expect(seenAgo('2026-11-28T12:05:00Z', now)).toBe('just now')
  })
})
