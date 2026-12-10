import { describe, expect, it } from 'vitest'
import { fixture as ix } from '@/lib/guide/calc/fixture'
import { nextInWallet, planGoals, walletInsights, walletReach } from '@/lib/guide/calc'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { adoptExample, DEFAULT_EXAMPLE, EXAMPLES, exampleById, exampleState } from './examples'
import { capNote, cardReachCounts, changeImpact, goalState, groupReach, rankReach, REACH_GROUPS, topProgramme } from './model'

const today = '2026-12-10'

describe('rankReach()', () => {
  it('puts the most miles first when balances are entered', () => {
    const ranked = rankReach(walletReach(ix, [{ card: 'atlas', balance: 100_000 }, { card: 'infinia', balance: 50_000 }]))
    const miles = ranked.filter((r) => r.best).map((r) => r.miles ?? 0)
    expect(miles).toEqual([...miles].sort((a, b) => b - a))
    expect(ranked.at(-1)?.best).toBeNull()
  })

  it('orders by the best rate without balances', () => {
    const ranked = rankReach(walletReach(ix, [{ card: 'atlas' }]))
    expect(ranked[0].best).not.toBeNull()
    expect(ranked.filter((r) => !r.best).every((r, i, all) => i === 0 || all[i - 1].best === null)).toBe(true)
  })
})

describe('groupReach()', () => {
  it('splits every programme into the five groups, with what is missing', () => {
    const groups = groupReach(data, walletReach(data, [{ card: 'kotak-air' }]))
    expect(groups.map((g) => g.group)).toEqual(REACH_GROUPS)
    const counted = groups.reduce((n, g) => n + g.reached.length + g.unconfirmed.length + g.missing.length, 0)
    expect(counted).toBe(data.programmes.length)
    expect(groups.reduce((n, g) => n + g.total, 0)).toBe(data.programmes.length)
  })
})

describe('capNote()', () => {
  it('explains a contribution cut by a shared allowance', () => {
    const reach = walletReach(ix, [{ card: 'atlas', balance: 100_000 }])
    const aero = reach.find((r) => r.programme.slug === 'aeroplan')
    const note = aero ? capNote(ix, aero.contributions[0]) : null
    expect(note?.allowance.amount).toBe(30_000)
    expect(note?.text).toMatch(/a year$/)
  })

  it('is null when nothing capped the transfer', () => {
    const reach = walletReach(ix, [{ card: 'infinia', balance: 10_000 }])
    const c = reach.find((r) => r.contributions.length)?.contributions[0]
    expect(c && capNote(ix, c)).toBeNull()
  })
})

describe('changeImpact()', () => {
  it('lists the routes a change touches, today and after, biggest loss first', () => {
    const rows = changeImpact(data, { card: 'axis-magnus-for-burgundy', balance: EXAMPLE_POINTS }, '2027-01-01')
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) {
      expect(r.before.ratio).not.toBeNull()
      if (r.after.status === 'ok') expect(r.after.miles).not.toBeNull()
    }
    const losses = rows.map((r) => r.loss ?? 0)
    expect(losses).toEqual([...losses].sort((a, b) => b - a))
  })

  it('gives rates only without a balance, and nothing for another date', () => {
    const rows = changeImpact(data, { card: 'axis-atlas' }, '2027-01-01')
    expect(rows.every((r) => r.before.miles === null && r.loss === null)).toBe(true)
    expect(changeImpact(data, { card: 'axis-atlas' }, '2030-01-01')).toEqual([])
  })
})

describe('goalState()', () => {
  it('reads the plan: no route, plan only, reached, short by balance or by cap', () => {
    const [none] = planGoals(ix, [{ card: 'infinia', balance: 10_000 }], [{ programme: 'marriott', target: 10_000 }])
    expect(goalState(none).kind).toBe('no-route')
    const [plan] = planGoals(ix, [{ card: 'atlas' }], [{ programme: 'aeroplan', target: 20_000 }])
    expect(goalState(plan)).toEqual({ kind: 'plan-only', fitsThisPeriod: true })
    const [done] = planGoals(ix, [{ card: 'atlas', balance: 100_000 }], [{ programme: 'aeroplan', target: 20_000 }])
    expect(goalState(done).kind).toBe('reached')
    const [cap] = planGoals(ix, [{ card: 'atlas', balance: 500_000 }], [{ programme: 'aeroplan', target: 500_000 }])
    expect(goalState(cap).kind).toBe('short-cap')
    const [bal] = planGoals(ix, [{ card: 'infinia', balance: 1_000 }], [{ programme: 'aeroplan', target: 500_000 }])
    expect(goalState(bal).kind).toBe('short-balance')
  })
})

describe('topProgramme() and cardReachCounts()', () => {
  it('finds the programme that would get the most', () => {
    const reach = walletReach(ix, [{ card: 'atlas', balance: 100_000 }])
    const top = topProgramme(reach)!
    const alliance = (r: (typeof reach)[number]) => r.programme.kind === 'airline' && ['Star Alliance', 'oneworld', 'SkyTeam'].includes(r.programme.alliance ?? '')
    const pool = reach.some((r) => alliance(r) && (r.miles ?? 0) > 0) ? reach.filter(alliance) : reach
    expect(top.miles).toBe(Math.max(...pool.map((r) => r.miles ?? 0)))
    expect(topProgramme(walletReach(ix, [{ card: 'atlas' }]))).toBeNull()
  })

  it('counts each card’s programmes', () => {
    const counts = cardReachCounts(data)
    expect(counts.size).toBe(data.cards.length)
    expect(counts.get('axis-atlas')).toBeGreaterThan(counts.get('kotak-air') ?? 0)
  })
})

describe('example wallets', () => {
  it('use real cards and real programmes', () => {
    for (const e of EXAMPLES) {
      expect(e.cards.every((c) => data.card(c))).toBe(true)
      expect(e.goals.every((g) => data.programme(g.programme))).toBe(true)
      expect(exampleState(e).cards.every((c) => c.balance === EXAMPLE_POINTS)).toBe(true)
    }
    expect(exampleById('nope')).toBe(DEFAULT_EXAMPLE)
  })

  it('the default example is rich, and the examples between them show all three kinds of suggestion', () => {
    const ins = walletInsights(data, exampleState(DEFAULT_EXAMPLE).cards, { today })
    expect(ins.programmes.reached).toBeGreaterThanOrEqual(25)
    expect(new Set(ins.cards.map((c) => c.bank)).size).toBe(ins.cards.length)
    expect(new Set(nextInWallet(ins.gaps).map((s) => s.kind)).size).toBeGreaterThanOrEqual(2)
    const kinds = new Set(EXAMPLES.flatMap((e) => nextInWallet(walletInsights(data, exampleState(e).cards, { today }).gaps).map((s) => s.kind)))
    expect(kinds).toEqual(new Set(['alliance', 'programme', 'cap']))
  })

  it('the default example reaches its goal programme, and the second has a change coming', () => {
    for (const e of EXAMPLES) {
      const [goal] = planGoals(data, exampleState(e).cards, e.goals)
      expect(goal.status).toBe('ok')
    }
    expect(walletInsights(data, exampleState(DEFAULT_EXAMPLE).cards, { today }).changes.length).toBeGreaterThan(0)
  })

  it('adopting an example keeps the cards, not the example balances or goals', () => {
    const s = adoptExample(DEFAULT_EXAMPLE, 'marble-stand')
    expect(s.cards.map((c) => c.card)).toEqual(DEFAULT_EXAMPLE.cards)
    expect(s.cards.every((c) => c.balance === null)).toBe(true)
    expect(s.goals).toEqual([])
    expect(s.material).toBe('marble-stand')
  })
})
