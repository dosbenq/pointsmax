import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('guide cn', () => {
  it('keeps a guide font size when a colour is merged in', () => {
    expect(cn('text-g-figure', 'text-g-ink')).toBe('text-g-figure text-g-ink')
    expect(cn('text-g-eyebrow text-g-ink-muted', 'text-g-accent')).toBe('text-g-eyebrow text-g-accent')
  })

  it('still lets a later font size win', () => {
    expect(cn('text-g-h2', 'text-g-h3')).toBe('text-g-h3')
  })
})
