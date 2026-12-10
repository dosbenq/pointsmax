import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { data } from '@/lib/guide/client-data'
import { announcedChanges, beforeTheDate, cardChange, changesView, eventHeadline, fractionWords } from '../guides/changes'
import { Countdown, DateText, StatusChip } from './DateAware'

describe('the changes model', () => {
  it('reads every announced change from the data, soonest first', () => {
    const events = announcedChanges(data)
    expect(events.length).toBeGreaterThan(0)
    expect(events.map((e) => e.effective)).toEqual([...events.map((e) => e.effective)].sort())
    for (const n of data.data.notices) expect(events.some((e) => e.effective === n.effective && n.cards.every((c) => e.cards.includes(c) || n.kind === 'transfer'))).toBe(true)
  })

  it('works out the Atlas change: rates, unchanged caps, and what a full allowance makes', () => {
    const c = cardChange(data, 'axis-atlas', '2027-01-01')!
    const a = c.allowances.find((s) => s.group === 'A')!
    expect(a.before?.amount).toBe(a.after?.amount)
    expect(a.fullBefore).toBe(60_000)
    expect(a.fullAfter).toBe(15_000)
    expect(a.calendarYear).toBe(true)
    const cut = c.bands.find((b) => b.group === 'A' && b.after)!
    expect(fractionWords(cut.factor)).toBe('a quarter as many')
    // Partners the notice does not clearly name get no number.
    expect(c.bands.some((b) => b.after === null && b.programmes.includes('british-airways-club'))).toBe(true)
  })

  it('works out the Burgundy change, where the cap shrinks too', () => {
    const a = cardChange(data, 'axis-magnus-for-burgundy', '2027-01-01')!.allowances.find((s) => s.group === 'A')!
    expect(a.after!.amount).toBeLessThan(a.before!.amount)
    expect(a.fullAfter!).toBeLessThan(a.fullBefore!)
  })

  it('before the date, only what is left of this year moves at today’s rate', () => {
    const a = cardChange(data, 'axis-atlas', '2027-01-01')!.allowances.find((s) => s.group === 'A')!
    const r = beforeTheDate(data, 'axis-atlas', a, 1_00_000, 20_000, '2027-01-01')!
    expect(r.left).toBe(10_000)
    expect(r.now.pointsUsed).toBe(10_000)
    expect(r.now.miles).toBe(20_000)
    expect(r.later!.miles).toBe(5_000)
    expect(r.freshOnDate).toBe(true)
  })
})

describe('the changes page wording, before and after a date', () => {
  const atlas = () => announcedChanges(data).find((e) => e.cards[0] === 'axis-atlas' && e.kind === 'transfer')!
  const fee = () => announcedChanges(data).find((e) => e.kind === 'fee')!

  it('says "change on" before the date and "changed on" from it', () => {
    expect(eventHeadline(data, atlas(), '2026-12-10')).toBe('Axis Atlas transfer rates change on 1 Jan 2027')
    expect(eventHeadline(data, atlas(), '2027-01-01')).toBe('Axis Atlas transfer rates changed on 1 Jan 2027')
    expect(eventHeadline(data, fee(), '2026-12-10')).toMatch(/annual fee changes on/)
  })

  it('counts down to the next date, and moves past a date once it is reached', () => {
    const before = changesView(data, '2026-12-10')
    expect(before.next).toBe('2027-01-01')
    expect(before.past).toHaveLength(0)
    const after = changesView(data, '2027-01-02')
    expect(after.next).toBe('2027-04-01')
    expect(after.dates.find((d) => d.date === '2027-01-01')!.status).toBe('past')
    expect(after.past.length).toBeGreaterThan(0)
    const end = changesView(data, '2030-01-01')
    expect(end.next).toBeNull()
    expect(end.upcoming).toHaveLength(0)
  })
})

describe('date-aware text follows the reader’s date after hydration', () => {
  afterEach(() => vi.useRealTimers())

  it('reads the reader’s date once hydrated, even when the build was earlier', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-05T10:00:00Z'))
    render(<p><DateText effective="2027-01-01" buildDate="2026-12-10" ahead="changes on" past="changed on" /></p>)
    expect(screen.getByText('changed on')).toBeInTheDocument()
  })

  it('shows days left before the date and "In effect" after', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T10:00:00Z'))
    const { unmount } = render(<StatusChip effective="2027-01-01" buildDate="2026-12-10" />)
    expect(screen.getByText('In 22 days')).toBeInTheDocument()
    unmount()
    vi.setSystemTime(new Date('2027-02-01T10:00:00Z'))
    render(<Countdown effective="2027-01-01" buildDate="2026-12-10" label="Axis Atlas" />)
    expect(screen.getByText('In effect since')).toBeInTheDocument()
  })
})
