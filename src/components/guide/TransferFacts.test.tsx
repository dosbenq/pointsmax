import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Transfer } from '@/lib/guide/types'
import { ConfidenceTags, ExampleLine, parseTableQuote, QuoteBlock, RatioFigure, sharedTerms, SourceSummary, TransferDetails, TransferTerms, UpcomingNote } from './TransferFacts'

const base: Transfer = {
  id: 'axis-atlas--singapore-krisflyer',
  rowId: 'axis#117',
  cardSlug: 'axis-atlas',
  bankSlug: 'axis',
  programSlug: 'singapore-krisflyer',
  program: 'Singapore Airlines KrisFlyer',
  programKind: 'airline',
  programNameInSource: 'Singapore Airlines KrisFlyer',
  ratioPoints: 1,
  ratioMiles: 2,
  minTransfer: '500 EDGE Miles',
  cap: null,
  capTerms: null,
  fee: null,
  transferTime: 'Up to 10 working days',
  conditions: 'Group A partner.',
  sourceUrl: 'https://bank.example/terms',
  sourceQuote: 'Points convert at 1:2.',
  confidence: 'official',
  sourceName: 'Axis Bank',
  sourceDate: null,
  corroborating: [],
  stale: false,
  details: null,
  offer: null,
  group: 'A',
  upcoming: null,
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

const upcoming = { effective: '2099-01-01', ratioPoints: 2, ratioMiles: 1, cap: null, capTerms: null, note: null, sourceName: 'Notice', sourceUrl: 'https://bank.example/notice.pdf', sourceQuote: 'For Group A: 2 = 1' }

describe('transfer facts', () => {
  it('says plainly when a term is not stated', () => {
    render(<TransferDetails transfer={base} />)
    expect(screen.getByText('Not stated')).toBeInTheDocument()
    expect(screen.getByText('Up to 10 working days')).toBeInTheDocument()
  })

  it('drops the group sentence from conditions in compact terms, and skips terms stated above', () => {
    render(<TransferTerms transfer={base} skip={['minTransfer']} />)
    expect(screen.queryByText('Group A partner.')).toBeNull()
    expect(screen.queryByText('500 EDGE Miles')).toBeNull()
  })

  it('finds terms shared by every row', () => {
    const rows = [base, { ...base, id: 'b' }, { ...base, id: 'c', transferTime: 'Up to 1 working day' }]
    expect(sharedTerms(rows).map((t) => t.key)).toEqual(['minTransfer'])
    expect(sharedTerms(rows.slice(0, 2))).toEqual([])
  })

  it('links the bank source with the date it was checked', () => {
    render(<SourceSummary transfer={base} />)
    expect(screen.getByRole('link', { name: "Axis Bank's own site" })).toHaveAttribute('href', 'https://bank.example/terms')
    expect(screen.getByText('10 Dec 2026')).toBeInTheDocument()
  })

  it('names the tracker, its date and how many others agree', () => {
    render(<SourceSummary transfer={reported} />)
    expect(screen.getByRole('link', { name: 'Reported by Live From A Lounge' })).toHaveAttribute('href', 'https://tracker.example/article')
    expect(screen.getByText(/2 Nov 2026/)).toBeInTheDocument()
    expect(screen.getByText(/1 other source/)).toBeInTheDocument()
  })

  it('labels reported, disputed, stale and partly confirmed rows', () => {
    const { rerender } = render(<ConfidenceTags transfer={{ ...reported, stale: true }} />)
    expect(screen.getByText('Reported')).toBeInTheDocument()
    expect(screen.getByText('May be out of date')).toBeInTheDocument()
    rerender(<ConfidenceTags transfer={{ ...reported, confidence: 'disputed' }} />)
    expect(screen.getByText('Sources disagree')).toBeInTheDocument()
    rerender(<ConfidenceTags transfer={{ ...base, confidence: 'official_partial' }} />)
    expect(screen.getByText('Partly confirmed')).toBeInTheDocument()
  })

  it('never shows a single ratio for a disputed row', () => {
    render(<RatioFigure transfer={{ ...reported, confidence: 'disputed' }} pointsName="Reward Points" />)
    expect(screen.getByText('Sources disagree')).toBeInTheDocument()
    expect(screen.queryByText(/become/)).toBeNull()
  })

  it('shows an announced change with its date, beside today’s rate', () => {
    const t = { ...base, upcoming }
    const { rerender } = render(<ExampleLine transfer={t} />)
    expect(screen.getByText('2,00,000')).toBeInTheDocument()
    expect(screen.getByText(/From 1 Jan 2099/)).toBeInTheDocument()
    expect(screen.getByText('50,000')).toBeInTheDocument()
    rerender(<ConfidenceTags transfer={t} />)
    expect(screen.getByText('Changes 1 Jan 2099')).toBeInTheDocument()
    rerender(<UpcomingNote transfer={t} pointsName="EDGE Miles" compact />)
    expect(screen.getByRole('link', { name: "The bank's notice" })).toHaveAttribute('href', 'https://bank.example/notice.pdf')
  })

  it('shows what a yearly cap allows, not one lakh, when the cap is smaller', () => {
    const groupA = { amount: 30000, unit: 'EDGE Miles', counts: 'card_points' as const, period: 'year' as const, per: null, shared: true, sharedWith: 'all Group A partners', group: 'A' as const }
    const t = { ...base, cap: '30,000 EDGE Miles a year (Group A)', capTerms: [groupA], upcoming: { ...upcoming, capTerms: [groupA] } }
    const { rerender, container } = render(<ExampleLine transfer={t} />)
    expect(container.textContent).toMatch(/Up to 30,000 a year → 60,000 miles/)
    expect(container.textContent).toMatch(/Group A cap, shared by all Group A partners/)
    expect(container.textContent).toMatch(/From 1 Jan 2099: 15,000/)
    expect(container.textContent).not.toMatch(/1,00,000/)
    rerender(<UpcomingNote transfer={t} pointsName="EDGE Miles" />)
    expect(container.textContent).toMatch(/up to 30,000 EDGE Miles a year become 15,000 miles \(Group A cap, shared by all Group A partners\)/)
  })

  it('keeps one lakh as the example when the row states no cap', () => {
    const { container } = render(<ExampleLine transfer={base} />)
    expect(container.textContent).toMatch(/1,00,000 → 2,00,000 miles/)
  })

  it('quotes the notice, with no rate, where it does not clearly cover the row', () => {
    const t = { ...base, upcoming: { ...upcoming, ratioPoints: null, ratioMiles: null, note: 'The notice does not name this partner.' } }
    render(<UpcomingNote transfer={t} pointsName="EDGE Miles" />)
    expect(screen.getByText(/does not name this partner/)).toBeInTheDocument()
    expect(screen.queryByText(/2 : 1/)).toBeNull()
  })

  it('lays out a table-row quote as a table without changing a word', () => {
    const quote = 'Program Partner Name | Atlas Credit Card | Horizon Credit Card || KrisFlyer | 1:2 | 1:1'
    expect(parseTableQuote(quote)).toEqual({ title: 'KrisFlyer', rows: [['Atlas Credit Card', '1:2'], ['Horizon Credit Card', '1:1']] })
    expect(parseTableQuote('Plain prose.')).toBeNull()
    render(<QuoteBlock quote={quote} cardSlugs={['axis-atlas']} label="Axis" />)
    expect(screen.getByText('Atlas Credit Card').closest('tr')).toHaveClass('font-semibold')
  })
})
