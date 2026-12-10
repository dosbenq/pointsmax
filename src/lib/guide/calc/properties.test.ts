// Property tests: invariants of the engine checked on every real route, with
// balances drawn from a seeded generator (deterministic: a failure reproduces).
import { describe, expect, it } from 'vitest'
import { data } from '../client-data'
import { allocate, allowancesFor, changeDates, milesFor, pointsNeeded, stepOf, termsAt, transfer, type Route, type When } from './index'

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const rand = rng(20261210)
/** Balances from tiny to large, log-spread, with the edge values every bank uses. */
function balances(n: number): number[] {
  const fixed = [0, 1, 99, 100, 499, 500, 1000, 2500, 9999, 30000, 30001, 100000, 1500000]
  return [...fixed, ...Array.from({ length: n }, () => Math.floor(10 ** (rand() * 7)))]
}

const pairs = data.data.routes.flatMap((r) => r.cards.map((card) => ({ card, r })))
const numbered = pairs.filter(({ r }) => r.tier !== 'unconfirmed')
const whens = (card: string): When[] => ['today', ...changeDates(data, [card])]

describe('transfer() on every real route', () => {
  it('covers the data', () => {
    expect(numbered.length).toBeGreaterThan(300)
  })

  it('never moves more than asked, moves whole steps, respects the minimum, and never exceeds the rate', () => {
    let ok = 0
    for (const { card, r } of numbered) {
      for (const when of whens(card)) {
        for (const points of balances(6)) {
          const t = transfer(data, card, r.programme, points, when)
          if (t.status !== 'ok') continue
          const where = `${card}>${r.programme} ${points} ${when}`
          const terms = termsAt(data, r as Route, when)
          const step = stepOf(t.ratio!, r.min)
          expect(t.pointsUsed, where).toBeLessThanOrEqual(points)
          expect(t.pointsUsed % step, where).toBe(0)
          if (t.pointsUsed > 0 && r.min?.points) expect(t.pointsUsed, where).toBeGreaterThanOrEqual(r.min.points)
          expect(t.miles, where).toBe(milesFor(t.pointsUsed, t.ratio!))
          expect(t.ratio, where).toEqual(terms.ratio)
          ok++
        }
      }
    }
    expect(ok).toBeGreaterThan(5000)
  })

  it('never lets a transfer use more of an allowance than it has, in the allowance’s own unit', () => {
    let states = 0
    for (const { card, r } of numbered) {
      for (const when of whens(card)) {
        for (const points of balances(4)) {
          const t = transfer(data, card, r.programme, points, when)
          if (t.status !== 'ok') continue
          for (const a of t.allowances) {
            expect(a.usedBefore + a.uses, `${card}>${r.programme} ${points} ${a.allowance.id}`).toBeLessThanOrEqual(a.allowance.amount)
            expect(a.remaining).toBe(a.allowance.amount - a.usedBefore - a.uses)
            const used = a.allowance.counts === 'card_points' ? t.pointsUsed : t.miles
            expect(a.uses).toBe(used)
            states++
          }
        }
      }
    }
    expect(states).toBeGreaterThan(1000)
  })

  it('gives more (or the same) for a bigger balance, never less', () => {
    for (const { card, r } of numbered) {
      const bs = balances(5).sort((a, b) => a - b)
      let prev = -1
      for (const points of bs) {
        const m = transfer(data, card, r.programme, points).miles
        expect(m, `${card}>${r.programme} ${points}`).toBeGreaterThanOrEqual(prev)
        prev = m
      }
    }
  })

  it('treats a per-transaction cap as more transfers, not fewer points', () => {
    let seen = 0
    for (const { card, r } of numbered) {
      const caps = data.capTerms(r.caps) ?? []
      const perTx = caps.find((c) => c.period === 'transaction')
      if (!perTx || caps.some((c) => c.period !== 'transaction')) continue
      seen++
      const big = perTx.amount * 3 + 7
      const t = transfer(data, card, r.programme, big)
      if (t.status !== 'ok') continue
      expect(t.transactions, `${card}>${r.programme}`).toBeGreaterThan(1)
      expect(t.limits.some((l) => l.kind === 'allowance')).toBe(false)
    }
    expect(seen).toBeGreaterThan(0)
  })

  it('gives no numbers for an unconfirmed route, at any balance', () => {
    for (const { card, r } of pairs.filter(({ r }) => r.tier === 'unconfirmed')) {
      for (const points of [0, 1000, 100000]) {
        const t = transfer(data, card, r.programme, points)
        expect(t.status).toBe('unconfirmed')
        expect([t.pointsUsed, t.miles, t.ratio]).toEqual([0, 0, null])
      }
    }
  })

  it('after an announced change, gives no numbers for a partner the notice does not cover, and today’s rate before it', () => {
    let unclear = 0
    for (const { card, r } of numbered) {
      if (!r.change) continue
      const after = transfer(data, card, r.programme, 100000, r.change.effective)
      const before = transfer(data, card, r.programme, 100000, 'today')
      expect(before.ratio).toEqual(r.ratio)
      if (r.change.ratio === null) {
        unclear++
        expect(after.status, `${card}>${r.programme}`).toBe('unclear')
        expect(after.miles).toBe(0)
      } else {
        expect(after.ratio).toEqual(r.change.ratio)
        expect(after.changed).toBe(true)
      }
    }
    expect(unclear).toBeGreaterThan(0)
  })
})

describe('allocate() across shared allowances', () => {
  it('never lets the partners on one allowance together use more than it holds', () => {
    let shared = 0
    for (const card of data.cards) {
      const routes = data.routesForCard(card.slug).filter((r) => r.tier !== 'unconfirmed')
      if (routes.length < 2) continue
      for (const when of whens(card.slug)) {
        const sends = routes.map((r) => ({ programme: r.programme, points: Math.floor(10 ** (3 + rand() * 3)) }))
        const { results, ledger } = allocate(data, card.slug, sends, when)
        const totals = new Map<string, { used: number; amount: number }>()
        for (const res of results) {
          for (const a of res.allowances) {
            const t = totals.get(a.allowance.id) ?? { used: 0, amount: a.allowance.amount }
            t.used += a.uses
            totals.set(a.allowance.id, t)
          }
        }
        for (const [id, t] of totals) {
          expect(t.used, `${card.slug} ${id} ${when}`).toBeLessThanOrEqual(t.amount)
          expect(ledger[id]).toBe(t.used)
          if (results.filter((x) => x.allowances.some((a) => a.allowance.id === id)).length > 1) shared++
        }
      }
    }
    expect(shared).toBeGreaterThan(0)
  })

  it('leaves the second partner on a shared allowance only what the first did not use', () => {
    // Axis Atlas Group A: one yearly allowance shared by every Group A partner.
    const [first, second] = data.routesForCard('axis-atlas').filter((r) => r.group === 'A' && r.tier === 'confirmed').map((r) => r.programme)
    const a = allowancesFor(data.route('axis-atlas', first)!, 'axis-atlas', data.capTerms(data.route('axis-atlas', first)!.caps))[0]
    const { results } = allocate(data, 'axis-atlas', [{ programme: first, points: a.amount - 10000 }, { programme: second, points: a.amount }])
    expect(results[0].pointsUsed).toBe(a.amount - 10000)
    expect(results[1].pointsUsed).toBe(10000)
  })
})

describe('pointsNeeded() then transfer(): reverse and forward agree', () => {
  it('the points it asks for deliver the target within the period, and one step fewer would not', () => {
    let checked = 0
    for (const { card, r } of numbered) {
      for (const when of whens(card)) {
        for (const target of [1, 1000, 25000, 80000, 400000]) {
          const n = pointsNeeded(data, card, r.programme, target, when)
          if (n.status !== 'ok' || !n.reachable) continue
          const where = `${card}>${r.programme} ${target} ${when}`
          expect(n.milesArriving, where).toBeGreaterThanOrEqual(target)
          if (n.fitsInOnePeriod) {
            const t = transfer(data, card, r.programme, n.pointsNeeded, when)
            expect(t.miles, where).toBeGreaterThanOrEqual(target)
            expect(t.pointsUsed, where).toBe(n.pointsNeeded)
            const step = stepOf(n.ratio!, r.min)
            const fewer = n.pointsNeeded - step
            if (fewer >= (r.min?.points ?? 0)) expect(transfer(data, card, r.programme, fewer, when).miles, where).toBeLessThan(target)
            checked++
          } else {
            expect(n.periods, where).toBeGreaterThan(1)
            expect(n.roomPerPeriod * n.periods, where).toBeGreaterThanOrEqual(n.pointsNeeded)
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(500)
  })
})
