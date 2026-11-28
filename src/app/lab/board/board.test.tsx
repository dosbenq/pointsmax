import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { TransferOption } from '../_kit/types'
import { DRUM, bestBonus, daysLeft, drumPath, fitText, ratioText, seatText, transferTimeText, viaText } from './flap'
import { ResultsBoard } from './BoardPanel'

const option: TransferOption = {
  program_id: 'p-united',
  program_slug: 'united',
  program_name: 'United MileagePlus',
  color_hex: '#0033A0',
  miles_held: 10_000,
  miles_available: 130_000,
  airline_search: { url: '/search-united', label: 'Search on United' },
  paths: [
    {
      from_program_id: 'p-chase',
      from_program_name: 'Chase Ultimate Rewards',
      points: 120_000,
      ratio_from: 1,
      ratio_to: 1,
      transfer_time_max_hrs: null,
      is_instant: true,
      bonus_pct: null,
      bonus_ends: null,
      miles: 120_000,
    },
  ],
}

const shortName = (id: string, fallback: string) => (id === 'p-chase' ? 'Chase UR' : id === 'p-united' ? 'United' : fallback)
const fmt = (n: number) => n.toLocaleString('en-US')

describe('split-flap drum', () => {
  it('turns forwards and ends on the target character', () => {
    expect(drumPath('A', 'D')).toEqual(['B', 'C', 'D'])
    expect(drumPath('A', 'A')).toEqual([])
  })

  it('wraps past the end of the drum', () => {
    const last = DRUM[DRUM.length - 1]
    expect(drumPath(last, 'A')).toEqual([' ', 'A'])
  })

  it('keeps long turns short so a row settles quickly', () => {
    const path = drumPath(' ', '9', 6)
    expect(path).toHaveLength(6)
    expect(path.at(-1)).toBe('9')
  })

  it('shows characters it does not know straight away', () => {
    expect(drumPath('A', '£')).toEqual(['£'])
  })

  it('fits text to the board width', () => {
    expect(fitText('Flying Blue', 12)).toBe('FLYING BLUE ')
    expect(fitText('120,000', 9, 'right')).toBe('  120,000')
    expect(fitText('Virgin Atlantic Flying Club', 12)).toHaveLength(12)
  })
})

describe('row facts', () => {
  it('describes the transfer exactly', () => {
    expect(ratioText({ ratio_from: 250, ratio_to: 200 })).toBe('5:4')
    expect(transferTimeText({ is_instant: false, transfer_time_max_hrs: 72 })).toBe('3d')
    expect(transferTimeText({ is_instant: false, transfer_time_max_hrs: null })).toBe('')
    expect(viaText(option, shortName)).toBe('via Chase UR 1:1 · instant + held')
  })

  it('picks the strongest running bonus', () => {
    const boosted = { ...option, paths: [{ ...option.paths[0], bonus_pct: 30, bonus_ends: '2026-12-10' }] }
    expect(bestBonus(option)).toBeNull()
    expect(bestBonus(boosted)).toEqual({ pct: 30, ends: '2026-12-10' })
    expect(daysLeft('2026-12-10', Date.parse('2026-12-01T12:00:00Z'))).toBe(9)
  })

  it('labels every seat state, never inventing a number', () => {
    expect(seatText({ status: 'not_checked' }, fmt)).toEqual({ text: 'not checked', tone: 'dim' })
    expect(seatText({ status: 'checking' }, fmt).tone).toBe('busy')
    expect(
      seatText({ status: 'found', miles: 57_500, taxes: { amount: 210.4, currency: 'USD' }, seats: 2, cabin: 'business', date: '2027-01-27', checked_at: '2026-11-28T00:00:00Z', source: 'you' }, fmt),
    ).toEqual({ text: '57,500 +$210', tone: 'good' })
    expect(seatText({ status: 'none_found', checked_at: '2026-11-28T00:00:00Z', source: 'shared' }, fmt).text).toBe('no seats')
  })
})

describe('ResultsBoard', () => {
  it('lists each airline with its real miles and opens the transfer steps', () => {
    const onCheckSeats = vi.fn()
    render(
      <ResultsBoard
        options={[option]}
        trip="JFK → LHR"
        region="us"
        fmt={fmt}
        shortName={shortName}
        now={Date.parse('2026-11-28T00:00:00Z')}
        seatFor={() => ({ status: 'not_checked' })}
        isExample={() => false}
        onCheckSeats={onCheckSeats}
      />,
    )

    expect(screen.getByText('United MileagePlus')).toBeInTheDocument()
    expect(screen.getByText('130,000 miles')).toBeInTheDocument()
    expect(screen.getByText('Seats: not checked')).toBeInTheDocument()

    const row = screen.getByRole('button', { expanded: false })
    fireEvent.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Chase Ultimate Rewards')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Search on United/ })).toHaveAttribute('href', '/search-united')

    fireEvent.click(screen.getByRole('button', { name: /Check live seats/ }))
    expect(onCheckSeats).toHaveBeenCalledWith('p-united')
  })

  it('marks example values', () => {
    render(
      <ResultsBoard
        options={[option]}
        trip="JFK → LHR"
        region="us"
        fmt={fmt}
        shortName={shortName}
        now={Date.parse('2026-11-28T00:05:00Z')}
        seatFor={() => ({ status: 'found', miles: 57_500, taxes: { amount: 210, currency: 'USD' }, seats: 2, cabin: 'business', date: '2027-01-27', checked_at: '2026-11-28T00:00:00Z', source: 'shared' })}
        isExample={() => true}
        onCheckSeats={() => {}}
      />,
    )
    expect(screen.getByText(/Example values/)).toBeInTheDocument()
    expect(screen.getByText('seen 5 min ago')).toBeInTheDocument()
    expect(screen.getByText('by a member')).toBeInTheDocument()
  })
})
