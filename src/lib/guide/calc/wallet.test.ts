import { describe, expect, it } from 'vitest'
import { fixture as ix } from './fixture'
import { bankShortName, COVERED_SHARE, HEAVY_RATIO, readWallet, suggestionReason, withArticle } from './read'
import { allocateWallet, cleanHoldings, nextInWallet, planGoals, walletInsights, walletReach } from './wallet'

const today = '2026-12-10'

describe('walletReach()', () => {
  it('lists every programme the wallet reaches, best route first', () => {
    const reach = walletReach(ix, [{ card: 'atlas' }, { card: 'infinia' }])
    const aero = reach.find((r) => r.programme.slug === 'aeroplan')
    expect(aero?.routes.map((r) => r.card)).toEqual(['atlas', 'infinia'])
    expect(aero?.best?.card).toBe('atlas')
    expect(aero?.miles).toBeNull()
    const marriott = reach.find((r) => r.programme.slug === 'marriott')
    expect(marriott).toMatchObject({ best: null, tier: 'unconfirmed' })
  })

  it('combines balances within every cap', () => {
    const reach = walletReach(ix, [{ card: 'atlas', balance: 100_000 }, { card: 'infinia', balance: 50_000 }])
    const aero = reach.find((r) => r.programme.slug === 'aeroplan')
    // Atlas sends its 30,000 allowance (60,000 miles), Infinia its 50,000 at 1:1.
    expect(aero?.miles).toBe(110_000)
    expect(aero?.contributions.map((c) => [c.card, c.points, c.miles])).toEqual([['atlas', 30_000, 60_000], ['infinia', 50_000, 50_000]])
  })

  it('shares a programme limit between cards of one bank', () => {
    const reach = walletReach(ix, [{ card: 'atlas', balance: 200_000 }, { card: 'magnus', balance: 200_000 }])
    const mm = reach.find((r) => r.programme.slug === 'mm')
    expect(mm?.miles).toBe(200_000)
    expect(mm?.contributions.map((c) => c.miles)).toEqual([200_000, 0])
  })

  it('cleans holdings: unknown and repeated cards go', () => {
    expect(cleanHoldings(ix, [{ card: 'atlas' }, { card: 'nope' }, { card: 'atlas' }]).map((h) => h.card)).toEqual(['atlas'])
  })
})

describe('allocateWallet()', () => {
  it('limits sends by balance and shared allowances', () => {
    const { results, balances } = allocateWallet(ix, [{ card: 'atlas', balance: 20_000 }], [
      { card: 'atlas', programme: 'aeroplan', points: 15_000 },
      { card: 'atlas', programme: 'krisflyer', points: 15_000 },
    ])
    expect(results.map((r) => r.pointsUsed)).toEqual([15_000, 5_000])
    expect(results[1].asked).toBe(15_000)
    expect(balances.atlas).toBe(0)
  })
})

describe('walletInsights()', () => {
  const wallet = [{ card: 'atlas' }, { card: 'magnus' }, { card: 'infinia' }]
  const ins = walletInsights(ix, wallet, { today })

  it('counts programmes in reach by kind', () => {
    expect(ins.programmes).toEqual({ reached: 4, airlines: 3, hotels: 1, unstated: 0, total: 7, totalAirlines: 5, totalHotels: 2 })
  })

  it('covers alliances', () => {
    expect(ins.alliances.map((a) => [a.alliance, a.reached, a.total])).toEqual([['Star Alliance', 3, 3], ['oneworld', 0, 1], ['SkyTeam', 0, 1], ['Unaligned', 0, 0]])
  })

  it('names the signature bank, workhorse, strongest route and tightest cap', () => {
    expect(ins.signatureBank).toEqual({ bank: 'axis', name: 'Axis Bank', cards: 2 })
    expect(ins.workhorse).toEqual({ card: 'atlas', programmes: 3 })
    expect(ins.strongestRoute).toMatchObject({ card: 'atlas', programme: 'aeroplan', ratio: [1, 2], kind: 'airline' })
    expect(ins.tightestCap).toMatchObject({ card: 'atlas', yearlyUnits: 60_000 })
    expect(ins.tightestCap?.allowance.id).toBe('card:atlas:year:A')
  })

  it('counts down to announced changes', () => {
    expect(ins.changes.map((c) => [c.card, c.notice.kind, c.daysUntil])).toEqual([['atlas', 'transfer', 22], ['atlas', 'fee', 203]])
    expect(walletInsights(ix, wallet, { today: '2027-03-01' }).changes.map((c) => c.notice.kind)).toEqual(['fee'])
  })

  it('finds gaps and the cards that fill them, never a closed card', () => {
    const kinds = ins.gaps.map((g) => g.kind)
    expect(kinds).toContain('alliance')
    const oneworld = ins.gaps.find((g) => g.kind === 'alliance' && g.alliance === 'oneworld')
    expect(oneworld?.fillers[0]).toMatchObject({ card: 'elite', programmes: ['avios'], tier: 'confirmed' })
    expect(ins.gaps.find((g) => g.kind === 'alliance' && g.alliance === 'SkyTeam')).toBeUndefined()
    const cap = ins.gaps.find((g) => g.kind === 'cap')
    expect(cap?.fillers.map((f) => f.card)).toEqual(['elite'])
    // Atlas is closed to new applicants: never suggested.
    const solo = walletInsights(ix, [{ card: 'infinia' }], { today })
    expect(solo.gaps.flatMap((g) => g.fillers.map((f) => f.card))).not.toContain('atlas')
  })

  it('suggests up to three, one card each', () => {
    const s = nextInWallet(ins.gaps)
    expect(s.length).toBeGreaterThan(0)
    expect(s.length).toBeLessThanOrEqual(3)
    expect(new Set(s.map((x) => x.card)).size).toBe(s.length)
    expect(s[0].kind).toBe('alliance')
  })

  it('handles an empty wallet', () => {
    const empty = walletInsights(ix, [], { today })
    expect(empty).toMatchObject({ workhorse: null, strongestRoute: null, tightestCap: null, signatureBank: null, totalPoints: null, gaps: [] })
  })

  it('totals entered points', () => {
    const w = walletInsights(ix, [{ card: 'atlas', balance: 1000 }, { card: 'elite', balance: 2000 }, { card: 'infinia', balance: null }], { today })
    expect(w.totalPoints).toBe(3000)
    expect(w.balances).toEqual([{ card: 'atlas', points: 1000 }, { card: 'elite', points: 2000 }])
  })
})

describe('planGoals()', () => {
  it('plans which card sends what, within caps and balances', () => {
    const [g] = planGoals(ix, [{ card: 'atlas', balance: 100_000 }, { card: 'infinia', balance: 100_000 }], [{ programme: 'aeroplan', target: 100_000 }])
    expect(g.plan.map((c) => [c.card, c.points, c.miles])).toEqual([['atlas', 30_000, 60_000], ['infinia', 40_000, 40_000]])
    expect(g).toMatchObject({ miles: 100_000, progress: 1, shortfall: 0, limitedBy: null })
  })

  it('says what stops a goal', () => {
    const [cap] = planGoals(ix, [{ card: 'atlas', balance: 100_000 }], [{ programme: 'aeroplan', target: 100_000 }])
    expect(cap).toMatchObject({ miles: 60_000, progress: 0.6, shortfall: 40_000, limitedBy: 'cap' })
    expect(cap.periodsAlone).toEqual({ card: 'atlas', periods: 2, period: 'year' })
    const [bal] = planGoals(ix, [{ card: 'atlas', balance: 10_000 }], [{ programme: 'aeroplan', target: 100_000 }])
    expect(bal).toMatchObject({ miles: 20_000, limitedBy: 'balance' })
  })

  it('shares balances and allowances between goals', () => {
    const goals = planGoals(ix, [{ card: 'atlas', balance: 100_000 }], [{ programme: 'aeroplan', target: 40_000 }, { programme: 'krisflyer', target: 40_000 }])
    expect(goals.map((g) => g.miles)).toEqual([40_000, 20_000])
  })

  it('shows the points needed when no balance is entered', () => {
    const [g] = planGoals(ix, [{ card: 'elite' }], [{ programme: 'avios', target: 10_000 }])
    expect(g).toMatchObject({ progress: null, miles: 10_000 })
    expect(g.plan[0].points).toBe(20_000)
  })

  it('shows the effect of an announced change', () => {
    const [g] = planGoals(ix, [{ card: 'atlas', balance: 100_000 }], [{ programme: 'aeroplan', target: 40_000 }])
    expect(g.afterChange).toMatchObject({ date: '2027-01-01', miles: 10_000, limitedBy: 'cap' })
    const [none] = planGoals(ix, [{ card: 'elite', balance: 100_000 }], [{ programme: 'avios', target: 10_000 }])
    expect(none.afterChange).toBeNull()
    expect(planGoals(ix, [{ card: 'elite' }], [{ programme: 'aeroplan', target: 1 }])[0].status).toBe('no-route')
  })
})

describe('readWallet()', () => {
  const ins = (cards: string[]) => walletInsights(ix, cards.map((card) => ({ card })), { today })
  const read = (cards: string[]) => readWallet(ix, ins(cards))

  it('reads an empty wallet', () => {
    expect(read([])).toEqual({ headline: 'An empty wallet, ready for its first card.', gap: 'Add a card to see where its points can go.' })
  })

  it('reads one card', () => {
    expect(read(['atlas']).headline).toBe('Star Alliance heavy, from a single Axis card.')
    expect(read(['elite']).headline).toBe('Star Alliance and oneworld, from a single SBI Card.')
  })

  it('names a bank habit when one bank holds two or more cards and leads', () => {
    expect(read(['atlas', 'magnus', 'infinia'])).toEqual({ headline: 'Star Alliance heavy, with an Axis habit.', gap: 'Star Alliance and hotels are covered; oneworld is out of reach.' })
    expect(read(['atlas', 'magnus']).headline).toBe('Star Alliance heavy, with an Axis habit.')
  })

  it('says "from all over the map" when no bank repeats', () => {
    expect(read(['elite', 'infinia']).headline).toBe('Star Alliance heavy, from all over the map.')
  })

  it('uses the top two traits when neither leads by the heavy ratio, hotels included', () => {
    expect(HEAVY_RATIO).toBe(2)
    expect(read(['plat']).headline).toBe('Hotels and oneworld, from a single Amex card.')
  })

  it('words the gap by coverage threshold', () => {
    expect(COVERED_SHARE).toBe(0.5)
    expect(read(['elite']).gap).toBe('The oneworld alliance is covered; SkyTeam is out of reach.')
    expect(read(['infinia']).gap).toBe('Star Alliance and hotels are covered; oneworld is out of reach.')
  })

  it('never uses digits in the headline', () => {
    for (const cards of [['atlas'], ['atlas', 'infinia', 'elite', 'plat'], ['magnus']]) expect(read(cards).headline).not.toMatch(/\d/)
  })

  it('picks the right article', () => {
    expect(['Axis', 'HDFC', 'Kotak', 'SBI Card', 'Amex', 'ICICI'].map(withArticle)).toEqual(['an Axis', 'an HDFC', 'a Kotak', 'an SBI Card', 'an Amex', 'an ICICI'])
    expect(['American Express India', 'Kotak Mahindra Bank', 'HDFC Bank', 'SBI Card'].map(bankShortName)).toEqual(['Amex', 'Kotak', 'HDFC', 'SBI Card'])
  })

  it('gives each suggestion a reason worded by its evidence', () => {
    const w = ins(['atlas', 'magnus', 'infinia'])
    const s = nextInWallet(w.gaps)
    expect(suggestionReason(ix, s[0])).toBe('Nothing in your wallet reaches oneworld yet. It reaches BA Club.')
    const cap = s.find((x) => x.kind === 'cap')
    if (cap) expect(suggestionReason(ix, cap)).toMatch(/^No stated maximum to /)
  })
})
