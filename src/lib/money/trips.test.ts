import { describe, expect, it } from 'vitest'
import { COUNTRIES } from '../geo/world'
import { PLACES } from '../geo/places'
import { buildMoney } from './model'
import { addRead, EMPTY_MONEY, sanitizeMoney, type MoneyState } from './money-state'
import { hideTrip, markCountry, NO_TRAVEL, spotIn, stopsIn, travelCost, visited, type Travel } from './trips'

const rs = (n: number) => Math.round(n * 100)
/** One account, whole months, the payments given. */
function read(from: string, to: string, rows: [string, string, number][], travel: Partial<Travel> = {}): MoneyState {
  const txns = rows.map(([date, text, amount], i) => ({ id: `t${i}`, account: 'hdfc-1111', date, text, amount: rs(amount), balance: null })).sort((a, b) => a.date.localeCompare(b.date))
  const state = addRead(EMPTY_MONEY, [{ kind: 'account', account: { id: 'hdfc-1111', source: 'hdfc', last4: '1111' }, info: { id: 's', account: 'hdfc-1111', from, to, rows: rows.length, adds: true }, txns }])
  return { ...state, travel: { ...NO_TRAVEL, ...travel } }
}
const pos = (where: string) => `POS 416021XXXXXX1234 ${where}`
const brief = (s: MoneyState) => buildMoney(s).trips.map((t) => [t.name, t.from, t.to, t.spent])

describe('the place in a payment', () => {
  it('is read from the end of a card payment', () => {
    expect(spotIn(pos('ICHIRAN RAMEN OSAKA JP'))?.name).toBe('Osaka')
    expect(spotIn(pos('CURLIES ANJUNA'))?.name).toBe('Goa')
    expect(spotIn(pos('CAFE NEW DELHI 1204'))?.name).toBe('Delhi')
    expect(spotIn(pos('BEACH CLUB PHUKET'))?.name).toBe('Phuket')
    expect(spotIn(pos('SOUVENIRS PORTUGAL'))?.isoN).toBe('620')
  })

  it('is not read from a shop named after a place, an online shop or UPI', () => {
    for (const text of [pos('GOA PORTUGUESE KITCHEN SAKET'), pos('PERTH FASHIONS LTD'), 'ECOM PUR AGODA SINGAPORE', 'ME DC SI 1 GITHUB SINGAPORE', 'POS PAYPAL.COM SINGAPORE', 'UPI-DUBAI BAZAAR-1']) expect(spotIn(text), text).toBeNull()
  })

  it('is read from what a visitor types', () => {
    expect(stopsIn('Osaka, Japan').map((s) => s.name)).toEqual(['Osaka'])
    expect(stopsIn('paris and zürich').map((s) => s.name)).toEqual(['Paris', 'Zurich'])
    expect(stopsIn('Singapore').map((s) => s.id)).toEqual(['SIN'])
    expect(stopsIn('Nani’s house')).toEqual([])
  })
})

describe('trips', () => {
  const goa: [string, string, number][] = [
    ['2026-09-20', 'UPI-INDIGO-INDIGO@YBL-1', -9000],
    ['2026-10-10', pos('CURLIES ANJUNA'), -1500],
    ['2026-10-11', 'UPI-SWIGGY-SWIGGY@YBL-1', -400],
    ['2026-10-12', pos('TITOS GOA'), -2100],
    ['2026-10-20', 'UPI-SWIGGY-SWIGGY@YBL-2', -300],
  ]
  // Bengaluru every month: home.
  const home = ['2026-08', '2026-09', '2026-10', '2026-11'].flatMap((m): [string, string, number][] => [[`${m}-04`, pos('TOIT BANGALORE'), -900], [`${m}-06`, pos('CHAI POINT BENGALURU'), -100], [`${m}-11`, 'UPI-SHANTI DEVI-SHANTI@YBL', -5000]])
  const state = read('2026-08-01', '2026-11-30', [...home, ...goa])

  it('take the flight booked before and every everyday payment on their days, but not home or what is paid monthly', () => {
    const [trip, ...rest] = buildMoney(state).trips
    expect(rest).toEqual([])
    expect(trip).toMatchObject({ name: 'Goa', from: '2026-10-10', to: '2026-10-12', days: 3, by: 'card', read: true, bookedSpent: rs(9000), thereSpent: rs(4000), spent: rs(13000) })
  })

  it('within India wait for three months of statements', () => {
    expect(brief(read('2026-10-01', '2026-10-31', goa))).toEqual([])
  })

  it('join places one after another', () => {
    expect(brief(read('2026-05-01', '2026-05-31', [['2026-05-02', pos('CAFE PARIS'), -10], ['2026-05-04', pos('LOUVRE PARIS'), -10], ['2026-05-06', pos('COOP ZURICH'), -10], ['2026-05-09', pos('SBB ZURICH'), -10]]))).toEqual([['Paris and Zurich', '2026-05-02', '2026-05-09', rs(40)]])
  })

  it('are not made of living somewhere, which still counts as been there', () => {
    const rows = Array.from({ length: 12 }, (_, i): [string, string, number] => [`2026-0${1 + Math.floor(i / 2)}-${i % 2 ? '20' : '12'}`, pos('DUANE READE NEW YORK'), -10])
    const money = buildMoney(read('2026-01-01', '2026-06-30', rows))
    expect([money.trips, money.lived]).toEqual([[], ['840']])
    expect(visited(money, NO_TRAVEL).map((v) => v.name)).toEqual(['United States'])
  })

  it('stay as the visitor corrected them', () => {
    const [found] = buildMoney(state).trips
    expect(brief({ ...state, travel: hideTrip(state.travel, found) })).toEqual([])
    // Typed in with other days: it replaces the one found, and takes those days' payments.
    const typed = { ...state, travel: { ...NO_TRAVEL, trips: [{ id: 'a', name: 'Goa', from: '2026-10-09', to: '2026-10-20' }] } }
    expect(brief(typed)).toEqual([['Goa', '2026-10-09', '2026-10-20', rs(13300)]])
    expect(brief({ ...typed, travel: hideTrip(typed.travel, buildMoney(typed).trips[0]) })).toEqual([['Goa', '2026-10-10', '2026-10-12', rs(13000)]])
    expect(brief({ ...state, travel: { ...NO_TRAVEL, out: [found.booked[0].id] } })).toEqual([['Goa', '2026-10-10', '2026-10-12', rs(4000)]])
  })

  it('without a statement have no cost', () => {
    const [old] = buildMoney(read('2026-08-01', '2026-11-30', [], { trips: [{ id: 'a', name: 'Osaka, Japan', from: '2019-04-01', to: '2019-04-09' }] })).trips
    expect(old).toMatchObject({ read: false, spent: 0, days: 9 })
  })

  it('compare a day away with one at home', () => {
    const money = buildMoney(state)
    const cost = travelCost(money.trips, money.rows, money.last, money.days)
    expect(cost.year).toEqual({ spent: rs(13000), days: 3, trips: 1 })
    expect(cost.away).toBe(Math.round(rs(4000) / 3))
    expect(cost.home).toBe(Math.round(rs(4 * 1000 + 3 * 5000 + 300) / 119))
  })
})

describe('countries', () => {
  it('come from trips, from the visitor and from the points map, never India', () => {
    const none = { trips: [], lived: [] }
    const travel = markCountry(NO_TRAVEL, '392', true)
    expect(visited(none, travel, ['702', '356']).map((v) => v.name)).toEqual(['Japan', 'Singapore'])
    expect(visited(none, markCountry(travel, '702', false), ['702']).map((v) => v.name)).toEqual(['Japan'])
    expect(markCountry(markCountry(travel, '392', false), '392', true)).toEqual(travel)
  })

  it('include the country of every place we know, once each', () => {
    const ids = COUNTRIES.map((c) => c.isoN)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of PLACES) expect(ids, p.country).toContain(p.isoN)
  })

  it('survive being saved, and anything else in their place', () => {
    const travel: Travel = { been: ['392'], not: ['702'], trips: [{ id: 'a', name: 'Goa', from: '2026-10-09', to: '2026-10-20' }], hidden: ['t1'], out: ['t2'] }
    expect(sanitizeMoney(JSON.parse(JSON.stringify({ ...EMPTY_MONEY, travel }))).travel).toEqual(travel)
    expect(sanitizeMoney({ travel: { been: ['x', 7], trips: [{ id: 'a', name: 'Goa', from: '2026-10-20', to: '2026-10-09' }] } }).travel).toEqual(NO_TRAVEL)
  })
})
