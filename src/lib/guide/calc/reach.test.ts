import { describe, expect, it } from 'vitest'
import { data } from '../client-data'
import { headlineRank, reachCount, reachPhrase, unstatedNote } from './reach'
import { termsAt, transfer } from './transfer'

describe('reachCount', () => {
  it('never counts partners an announced change leaves unstated as lost reach', () => {
    const today = reachCount(data, 'axis-atlas')
    const after = reachCount(data, 'axis-atlas', '2027-01-01')
    expect(after.programmes).toBe(today.programmes)
    expect(today.unstated).toBe(0)
    expect(after.unstated).toBeGreaterThan(0)
    expect(after.numbered + after.unstated).toBe(after.programmes)
    for (const p of after.unstatedProgrammes) {
      const route = data.route('axis-atlas', p)!
      expect(termsAt(data, route, '2027-01-01').status).toBe('unclear')
    }
  })

  it('leads with an alliance airline, not the programme with the most units', () => {
    const results = data.routesForCard('axis-atlas').map((r) => transfer(data, 'axis-atlas', r.programme, 1_00_000))
    const top = headlineRank(data, results)!
    expect(top.role).toBe('alliance-airline')
    expect(['Star Alliance', 'oneworld', 'SkyTeam']).toContain(data.programme(top.result.programme)?.alliance)
    const most = Math.max(...results.filter((r) => r.status === 'ok').map((r) => r.miles))
    expect(top.result.miles).toBeLessThanOrEqual(most)
    // Every alliance airline result is at most the lead.
    for (const r of results) {
      const p = data.programme(r.programme)
      if (r.status === 'ok' && p?.kind === 'airline' && ['Star Alliance', 'oneworld', 'SkyTeam'].includes(p.alliance ?? '')) expect(r.miles).toBeLessThanOrEqual(top.result.miles)
    }
    expect(headlineRank(data, [])).toBeNull()
  })

  it('phrases the count with the unstated tail only when there is one', () => {
    expect(reachPhrase({ programmes: 27, unstated: 0 })).toBe('27 programmes')
    expect(reachPhrase({ programmes: 27, unstated: 10 })).toBe('27 programmes, 10 with rates not yet stated')
    expect(reachPhrase({ programmes: 1, unstated: 1 })).toBe('1 programme, 1 with a rate not yet stated')
    expect(unstatedNote({ unstated: 0 })).toBeNull()
  })
})
