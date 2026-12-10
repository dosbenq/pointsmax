import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

// next/font only works inside the Next compiler.
vi.mock('./fonts', () => ({ displayFont: { variable: 'font-display-var' }, textFont: { variable: 'font-text-var' } }))

const { GuideShell } = await import('./GuideShell')
// Transfer facts are tested in TransferFacts.test.tsx.

describe('GuideShell', () => {
  it('shows the preview ribbon when sample data is loaded', () => {
    render(<GuideShell sample>page</GuideShell>)
    expect(screen.getByRole('status')).toHaveTextContent('Layout preview: sample data, not yet verified')
  })

  it('has no ribbon once the data is all real', () => {
    render(<GuideShell sample={false}>page</GuideShell>)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('marks the current section in the navigation', () => {
    render(<GuideShell sample={false} current="/cards">page</GuideShell>)
    for (const link of screen.getAllByRole('link', { name: 'Cards' }).filter((l) => l.closest('header'))) {
      expect(link).toHaveAttribute('aria-current', 'page')
    }
  })
})
