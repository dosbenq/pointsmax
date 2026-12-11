import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { transfer } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { ChangeTable } from './ChangeTable'
import { allowanceSentences, announcedChanges, bandRows, cardChange, eventLabel, fractionWords, heldFirst } from './changes'

describe('the changes model', () => {
  it('reads every announced change from the data, soonest first', () => {
    const events = announcedChanges(data)
    expect(events.length).toBeGreaterThan(0)
    expect(events.map((e) => e.effective)).toEqual([...events.map((e) => e.effective)].sort())
    for (const n of data.data.notices) expect(events.some((e) => e.effective === n.effective && e.kind === n.kind && n.cards.every((c) => e.cards.includes(c) || n.kind === 'transfer'))).toBe(true)
    expect(new Set(events.map((e) => e.id)).size).toBe(events.length)
  })

  it('works out the Atlas change: rates, unchanged caps, and partners with no new rate', () => {
    const c = cardChange(data, 'axis-atlas', '2027-01-01')!
    const a = c.allowances.find((s) => s.group === 'A')!
    expect(a.before?.amount).toBe(a.after?.amount)
    const cut = c.bands.find((b) => b.group === 'A' && b.after)!
    expect(fractionWords(cut.factor)).toBe('a quarter as many')
    expect(c.bands.some((b) => b.after === null && b.programmes.includes('british-airways-club'))).toBe(true)
    expect(allowanceSentences(data, c)[0]).toMatch(/^Group A limit: .*, unchanged\.$/)
  })

  it('works out the Burgundy change, where the cap shrinks too', () => {
    const c = cardChange(data, 'axis-magnus-for-burgundy', '2027-01-01')!
    const a = c.allowances.find((s) => s.group === 'A')!
    expect(a.after!.amount).toBeLessThan(a.before!.amount)
    expect(allowanceSentences(data, c)[0]).toMatch(/^Group A limit falls from .* to .* on 1 Jan 2027\.$/)
  })

  it('before and after figures are transfer() on each side of the date', () => {
    const c = cardChange(data, 'axis-atlas', '2027-01-01')!
    for (const row of bandRows(data, c, 1_00_000)) {
      expect(row.today?.miles).toBe(transfer(data, 'axis-atlas', row.programme, 1_00_000, 'today').miles)
      if (row.band.after) expect(row.after?.miles).toBe(transfer(data, 'axis-atlas', row.programme, 1_00_000, '2027-01-01').miles)
      else expect(row.after).toBeNull()
    }
    const krisflyerBand = bandRows(data, c, 1_00_000).find((r) => r.band.programmes.includes('singapore-krisflyer'))!
    expect([krisflyerBand.today?.miles, krisflyerBand.after?.miles]).toEqual([60_000, 15_000])
    // No balance, no figures: rates only.
    expect(bandRows(data, c, null).every((r) => r.today === null && r.after === null)).toBe(true)
  })

  it('puts the reader’s own changes first, and only those still ahead', () => {
    const events = announcedChanges(data)
    const mine = heldFirst(events, ['axis-magnus'], '2026-12-11')
    expect(mine[0].cards).toContain('axis-magnus')
    expect(mine.map((e) => e.id).sort()).toEqual(events.map((e) => e.id).sort())
    expect(heldFirst(events, [], '2026-12-11')).toEqual(events)
    expect(heldFirst(events, ['axis-magnus'], '2030-01-01')).toEqual(events)
  })

  it('names each change plainly', () => {
    const e = announcedChanges(data).find((x) => x.cards[0] === 'axis-atlas' && x.kind === 'transfer')!
    expect(eventLabel(data, e)).toBe('Axis Atlas transfer rates')
    expect(eventLabel(data, announcedChanges(data).find((x) => x.kind === 'fee')!)).toMatch(/annual fee$/)
  })
})

describe('the before-and-after table', () => {
  const change = cardChange(data, 'axis-atlas', '2027-01-01')!

  it('shows rates only until a balance is typed, then the figures within the limits', () => {
    const { rerender } = render(<ChangeTable index={data} change={change} points={null} id="t" />)
    const table = screen.getByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(change.bands.length + 1)
    expect(table.textContent).not.toMatch(/miles$/m)
    rerender(<ChangeTable index={data} change={change} points={1_00_000} id="t" />)
    const row = within(screen.getByRole('table')).getAllByRole('row').find((r) => r.textContent?.includes('KrisFlyer'))!
    expect(row.textContent).toContain('60,000')
    expect(row.textContent).toContain('15,000')
  })

  it('shows no figure where the notice gives no new rate', () => {
    render(<ChangeTable index={data} change={change} points={1_00_000} id="u" />)
    expect(screen.getAllByText('No new rate stated, so no figure').length).toBe(change.bands.filter((b) => !b.after).length)
  })
})
