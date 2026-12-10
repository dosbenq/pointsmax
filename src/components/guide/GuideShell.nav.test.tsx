import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

// next/font only works inside the Next compiler.
vi.mock('./fonts', () => ({ displayFont: { variable: 'font-display-var' }, textFont: { variable: 'font-text-var' } }))

const { GuideShell } = await import('./GuideShell')

describe('site header and footer', () => {
  it('links the footer to every section and to privacy and terms', () => {
    render(<GuideShell sample={false}>page</GuideShell>)
    const footer = within(screen.getByRole('contentinfo'))
    const links = Object.fromEntries(footer.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]))
    expect(links).toMatchObject({
      Guides: '/guides',
      Cards: '/cards',
      Programmes: '/programs',
      Compare: '/compare',
      Changes: '/changes',
      Wallet: '/wallet',
      'How we check': '/how-we-check',
      Privacy: '/privacy',
      Terms: '/terms',
    })
  })

  it('has no links to the removed search tool or old region pages', () => {
    render(<GuideShell sample={false}>page</GuideShell>)
    expect(screen.queryByText(/search tool/i)).toBeNull()
    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('href')).not.toMatch(/^\/(in|us)(\/|$)/)
    }
  })

  it('puts the page content in the main landmark the skip link targets', () => {
    render(<GuideShell sample={false}>page body</GuideShell>)
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
    expect(screen.getByRole('main')).toHaveTextContent('page body')
  })
})
