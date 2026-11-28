import { describe, expect, it } from 'vitest'
import { firstUnanswered, isAnswered, nextStep, previousStep, STEPS, validWallet, type Answers } from './steps'
import { formatNumber, ratioLabel, ticketDate, transferTimeLabel } from './format'

const empty: Answers = { origin: '', destination: '', date: '2027-01-27', cabin: 'business', passengers: 1, wallet: [] }

describe('boarding-pass question flow', () => {
  it('asks from, to, when, then wallet', () => {
    expect(STEPS).toEqual(['from', 'to', 'when', 'wallet'])
    expect(nextStep('from')).toBe('to')
    expect(nextStep('wallet')).toBe('done')
    expect(previousStep('to')).toBe('from')
    expect(previousStep('from')).toBeNull()
  })

  it('starts at the first unanswered question and skips everything when prefilled', () => {
    expect(firstUnanswered(empty)).toBe('from')
    expect(firstUnanswered({ ...empty, origin: 'JFK' })).toBe('to')
    const full: Answers = { ...empty, origin: 'JFK', destination: 'LHR', wallet: [{ program_id: 'chase', amount: '120,000' }] }
    expect(firstUnanswered(full)).toBe('done')
  })

  it('rejects a destination equal to the origin and empty balances', () => {
    expect(isAnswered('to', { ...empty, origin: 'JFK', destination: 'JFK' })).toBe(false)
    expect(isAnswered('wallet', { ...empty, wallet: [{ program_id: 'chase', amount: '' }] })).toBe(false)
    expect(validWallet([{ program_id: 'chase', amount: '120,000' }, { program_id: '', amount: '5' }])).toEqual([
      { program_id: 'chase', amount: 120000 },
    ])
  })
})

describe('ticket formatting', () => {
  it('prints ratios, times, dates and numbers like a ticket', () => {
    expect(ratioLabel({ ratio_from: 250, ratio_to: 200 })).toBe('5:4')
    expect(transferTimeLabel({ is_instant: true, transfer_time_max_hrs: null })).toBe('Instant')
    expect(transferTimeLabel({ is_instant: false, transfer_time_max_hrs: 72 })).toBe('Up to 3 days')
    expect(ticketDate('2027-01-27', 'us')).toBe('27 JAN')
    expect(formatNumber(1234567, 'in')).toBe('12,34,567')
  })
})
