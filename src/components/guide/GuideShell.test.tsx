import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Transfer } from '@/lib/guide/types'

// next/font only works inside the Next compiler.
vi.mock('./fonts', () => ({ displayFont: { variable: 'font-display-var' }, textFont: { variable: 'font-text-var' } }))

const { GuideShell } = await import('./GuideShell')
const { TransferDetails, SourceLine, ConfidenceTags, RatioFigure } = await import('./TransferFacts')

const base: Transfer = {
  id: 'hdfc-infinia--air-india-maharaja-club',
  cardSlug: 'hdfc-infinia',
  programSlug: 'air-india-maharaja-club',
  program: 'Air India Maharaja Club',
  programKind: 'airline',
  ratioPoints: 2,
  ratioMiles: 1,
  minTransfer: null,
  cap: null,
  fee: null,
  transferTime: '7 working days',
  conditions: null,
  sourceUrl: 'https://bank.example/terms',
  sourceQuote: 'Points convert at 2:1.',
  confidence: 'official',
  sourceName: null,
  sourceDate: null,
  corroborating: [],
  stale: false,
  sourceNotes: null,
  checkedOn: '2026-12-10',
  sample: false,
}

const reported: Transfer = {
  ...base,
  confidence: 'reported',
  sourceUrl: 'https://tracker.example/article',
  sourceQuote: null,
  sourceName: 'Live From A Lounge',
  sourceDate: '2026-11-02',
  corroborating: [{ name: 'Card Insider', url: 'https://other.example/post', date: null, quote: null }],
}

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

describe('transfer facts', () => {
  it('says plainly when the page did not state a cap', () => {
    render(<TransferDetails transfer={base} />)
    expect(screen.getByText('Not stated on the page we read')).toBeInTheDocument()
    expect(screen.getByText('7 working days')).toBeInTheDocument()
  })

  it('links the source with the date it was checked', () => {
    render(<SourceLine transfer={base} />)
    expect(screen.getByRole('link', { name: 'Bank’s own page (bank.example)' })).toHaveAttribute('href', 'https://bank.example/terms')
    expect(screen.getByText('10 Dec 2026')).toBeInTheDocument()
  })

  it('names the tracker and its date for reported rows, with the reason', () => {
    render(<SourceLine transfer={reported} />)
    expect(screen.getByRole('link', { name: 'Reported by Live From A Lounge, 2 Nov 2026' })).toHaveAttribute('href', 'https://tracker.example/article')
    expect(screen.getByRole('link', { name: 'Card Insider' })).toBeInTheDocument()
    expect(screen.getByText(/only after login, so we rely on named trackers/)).toBeInTheDocument()
    expect(screen.queryByText(/Bank’s own page/)).toBeNull()
  })

  it('labels reported, disputed and stale rows', () => {
    const { rerender } = render(<ConfidenceTags transfer={{ ...reported, stale: true }} />)
    expect(screen.getByText('Reported')).toBeInTheDocument()
    expect(screen.getByText('May be out of date')).toBeInTheDocument()
    rerender(<ConfidenceTags transfer={{ ...reported, confidence: 'disputed' }} />)
    expect(screen.getByText('Sources disagree')).toBeInTheDocument()
  })

  it('never shows a single ratio for a disputed row', () => {
    render(<RatioFigure transfer={{ ...reported, confidence: 'disputed', conditions: 'One tracker says 2:1, another 3:1.' }} pointsName="Reward Points" />)
    expect(screen.getByText('Sources disagree')).toBeInTheDocument()
    expect(screen.queryByText(/become/)).toBeNull()
  })

  it('shows what the sources say instead of cap and time for a disputed row', () => {
    render(<TransferDetails transfer={{ ...reported, confidence: 'disputed', conditions: 'Trackers disagree on the ratio.' }} />)
    expect(screen.getByText('Trackers disagree on the ratio.')).toBeInTheDocument()
    expect(screen.queryByText('Transfer time')).toBeNull()
  })

  it('shows a minimum written in the bank’s words as is', () => {
    render(<TransferDetails transfer={{ ...base, minTransfer: '300 EDGE Reward Points per request' }} />)
    expect(screen.getByText('300 EDGE Reward Points per request')).toBeInTheDocument()
  })

  it('labels partly confirmed and sample transfers', () => {
    render(<ConfidenceTags transfer={{ ...base, confidence: 'official_partial', sample: true }} />)
    expect(screen.getByText('Partly confirmed')).toBeInTheDocument()
    expect(screen.getByText('Sample')).toBeInTheDocument()
  })
})
