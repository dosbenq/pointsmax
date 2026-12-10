import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Transfer } from '@/lib/guide/types'
import { JumpList, TransferRow } from './TransferRow'

const groupA = { amount: 30000, unit: 'EDGE Miles', counts: 'card_points' as const, period: 'year' as const, per: null, shared: true, sharedWith: 'all Group A partners', group: 'A' as const }

const t: Transfer = {
  id: 'axis-atlas--singapore-krisflyer', rowId: 'axis#1', cardSlug: 'axis-atlas', bankSlug: 'axis', programSlug: 'singapore-krisflyer',
  program: 'Singapore Airlines KrisFlyer', programKind: 'airline', programNameInSource: null, ratioPoints: 1, ratioMiles: 2,
  minTransfer: '500 EDGE Miles', cap: '30,000 EDGE Miles a year (Group A)', capTerms: [groupA], fee: null, transferTime: 'Up to 10 working days',
  conditions: 'Group A partner.', sourceUrl: 'https://bank.example/terms', sourceQuote: 'Points convert at 1:2.', confidence: 'official',
  sourceName: 'Axis Bank', sourceDate: null, corroborating: [], stale: false, details: 'Transfers cannot be reversed.', offer: null,
  group: 'A', upcoming: null, dispute: null, checkedOn: '2026-12-10', sample: false,
}

describe('compact transfer row', () => {
  it('shows name, rate, the capped figure and tags in the summary, and keeps everything else in the same HTML behind a disclosure', () => {
    const { container } = render(<ul><TransferRow transfer={t} pointsName="EDGE Miles" title="KrisFlyer" cardSlugs={['axis-atlas']} id="t-singapore-krisflyer" capScope={false} /></ul>)
    const summary = container.querySelector('summary')
    expect(summary?.textContent).toMatch(/KrisFlyer/)
    expect(summary?.textContent).toMatch(/1:2/)
    expect(summary?.textContent).toMatch(/Up to 30,000 a year → 60,000 miles/)
    expect(summary?.textContent).toMatch(/Confirmed/i)
    // The section heading states the shared cap, so the row does not repeat it.
    expect(summary?.textContent).not.toMatch(/shared by/)
    const details = container.querySelector('details')
    expect(details?.open).toBe(false)
    // Folded, but present: cap, arrival, minimum, source, quote and notes.
    for (const text of ['30,000 EDGE Miles a year (Group A)', 'Up to 10 working days', '500 EDGE Miles', 'Transfers cannot be reversed.']) {
      expect(details?.textContent).toContain(text)
    }
    expect(screen.getByText(/Points convert at 1:2/)).toBeInTheDocument()
    expect(container.querySelector('li#t-singapore-krisflyer')).not.toBeNull()
  })

  it('shows no ratio for a disputed row', () => {
    const { container } = render(<ul><TransferRow transfer={{ ...t, confidence: 'disputed', conditions: 'Sources differ.' }} pointsName="EDGE Miles" title="KrisFlyer" cardSlugs={[]} /></ul>)
    const summary = container.querySelector('summary')
    expect(summary?.textContent).toMatch(/Sources disagree/)
    expect(summary?.textContent).not.toMatch(/1:2|60,000/)
  })

  it('states both sides of a disagreement, each named, dated and linked', () => {
    const dispute = { id: 'x', question: null, sides: [
      { label: 'A direct route was reported', claims: [{ source_name: 'PointsMath', url: 'https://pm.example/a', date: '2025-09-30', date_is: 'published' as const, quote: 'HDFC Adds Marriott Bonvoy', note: null }] },
      { label: 'No direct route', claims: [{ source_name: 'PickMyCard', url: 'https://pmc.example/b', date: '2026-07-26', date_is: 'published' as const, quote: 'HDFC does not carry Marriott Bonvoy', note: null }] },
    ] }
    const { container } = render(<ul><TransferRow transfer={{ ...t, confidence: 'disputed', conditions: 'Sources disagree on a direct route.', dispute }} pointsName="Reward Points" title="Marriott" cardSlugs={[]} /></ul>)
    const details = container.querySelector('details')
    expect(details?.textContent).toMatch(/What each side says/)
    expect(details?.textContent).toMatch(/A direct route was reported.*PointsMath, 30 Sep 2025.*No direct route.*PickMyCard, 26 Jul 2026/)
    expect(screen.getByRole('link', { name: 'PickMyCard' })).toHaveAttribute('href', 'https://pmc.example/b')
    expect(container.querySelector('summary')?.textContent).not.toMatch(/1:2/)
  })

  it('lists jump links with counts, and nothing for a single list', () => {
    const { container, rerender } = render(<JumpList items={[{ href: '#a', text: 'Group A · Airlines', count: 16 }, { href: '#b', text: 'Group B · Hotels', count: 5 }]} />)
    expect(container.querySelectorAll('a')).toHaveLength(2)
    expect(container.textContent).toMatch(/Group A · Airlines16/)
    rerender(<JumpList items={[{ href: '#a', text: 'Airlines', count: 3 }]} />)
    expect(container.querySelector('nav')).toBeNull()
  })
})
