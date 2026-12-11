// The map's state: sanitising, share links (round trips for generated maps and
// hostile input that must never throw or let an unknown id through), toggles.
import { describe, expect, it } from 'vitest'
import { HOMES, KNOWN_PLACES, PLACES } from '../../geo/places'
import { decodeMap, emptyMap, encodeMap, mapShareHref, MAX_MARKS, sanitizeMap, toggleMark, type MapState } from './map-state'
import { createMapStore, loadMap, readSharedMap, type StorageLike } from './map-store'

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const rand = rng(20261211)
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]

function randomMap(): MapState {
  const ids = () => [...new Set(Array.from({ length: Math.floor(rand() * 12) }, () => pick(PLACES).id))]
  return { v: 1, home: pick(HOMES).id, been: ids(), want: ids() }
}

function isValid(s: MapState) {
  expect(Object.keys(s).sort()).toEqual(['been', 'home', 'v', 'want'])
  expect(KNOWN_PLACES.home(s.home)).toBe(true)
  for (const list of [s.been, s.want]) {
    expect(new Set(list).size).toBe(list.length)
    expect(list.length).toBeLessThanOrEqual(MAX_MARKS)
    for (const id of list) expect(KNOWN_PLACES.place(id)).toBe(true)
  }
}

describe('map share links', () => {
  it('round-trip generated maps', () => {
    for (let i = 0; i < 300; i++) {
      const m = randomMap()
      expect(decodeMap(encodeMap(m), KNOWN_PLACES)).toEqual(m)
    }
  })

  it('read the documented example', () => {
    expect(decodeMap('1~h:BOM~b:DXB.SIN.BKK~w:TYO.SYD', KNOWN_PLACES)).toEqual({ v: 1, home: 'BOM', been: ['DXB', 'SIN', 'BKK'], want: ['TYO', 'SYD'] })
    expect(mapShareHref({ v: 1, home: 'DEL', been: ['DXB'], want: [] })).toBe('/map?m=1~h:DEL~b:DXB')
  })

  it('stay short: forty marks fit in about 170 characters', () => {
    const m: MapState = { v: 1, home: 'DEL', been: PLACES.slice(0, 20).map((p) => p.id), want: PLACES.slice(20, 40).map((p) => p.id) }
    expect(encodeMap(m).length).toBeLessThan(180)
  })

  it('never throw and never let an unknown id through on hostile input', () => {
    const junk = ['', '1', '2~h:BOM', '1~h:XXX~b:DXB', '1~b:DXB.dxb.<script>.DXB~w:', '1~~~:~h:', '1~h:BOM~b:' + 'DXB.'.repeat(2000), '1~q:zzz~h:MAA', '%E0%A4%A']
    for (const s of junk) {
      const out = decodeMap(s, KNOWN_PLACES)
      if (out) isValid(out)
    }
    for (let i = 0; i < 500; i++) {
      const s = Array.from({ length: Math.floor(rand() * 40) }, () => pick(['1', '~', 'h:', 'b:', 'w:', '.', 'DXB', 'BOM', 'x', ':', 'TYO', 'ÿ'])).join('')
      const out = decodeMap(s, KNOWN_PLACES)
      if (out) isValid(out)
    }
    expect(decodeMap('2~h:BOM', KNOWN_PLACES)).toBeNull()
    expect(decodeMap('1~h:XXX~b:DXB', KNOWN_PLACES)?.home).toBe('DEL')
    expect(decodeMap('1~q:zzz~h:MAA', KNOWN_PLACES)?.home).toBe('MAA')
    expect(readSharedMap('?m=1~h:CCU~w:LON')).toEqual({ v: 1, home: 'CCU', been: [], want: ['LON'] })
    expect(readSharedMap('?w=1~axis-atlas')).toBeNull()
  })
})

describe('sanitizeMap', () => {
  it('makes anything valid', () => {
    for (const raw of [null, 1, 'x', [], { home: 4 }, { been: 'DXB' }, { been: ['DXB', 'DXB', 5, 'nope'], want: [{}] }, { v: 9, home: 'BOM', been: ['LON'] }]) isValid(sanitizeMap(raw, KNOWN_PLACES))
    expect(sanitizeMap({ v: 9, home: 'BOM', been: ['LON', 'LON'] }, KNOWN_PLACES)).toEqual({ v: 1, home: 'BOM', been: ['LON'], want: [] })
  })
})

describe('toggleMark', () => {
  it('marks and unmarks; been and want to go are independent', () => {
    let s = emptyMap(KNOWN_PLACES)
    s = toggleMark(s, 'been', 'DXB')
    s = toggleMark(s, 'want', 'DXB')
    expect(s).toMatchObject({ been: ['DXB'], want: ['DXB'] })
    s = toggleMark(s, 'been', 'DXB')
    expect(s).toMatchObject({ been: [], want: ['DXB'] })
  })
})

describe('the map store', () => {
  const memory = (): StorageLike & { data: Record<string, string> } => {
    const data: Record<string, string> = {}
    return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v } }
  }

  it('saves under its own key, apart from the wallet, and reads it back', () => {
    const storage = memory()
    const store = createMapStore(storage)
    store.setHome('BOM')
    store.toggle('been', 'SIN')
    store.toggle('want', 'TYO')
    expect(Object.keys(storage.data)).toEqual(['pm.map'])
    expect(loadMap(storage)).toEqual({ v: 1, home: 'BOM', been: ['SIN'], want: ['TYO'] })
  })

  it('falls back to the empty map on bad or blocked storage', () => {
    expect(loadMap({ getItem: () => '{nope', setItem: () => {} })).toEqual(emptyMap(KNOWN_PLACES))
    expect(loadMap({ getItem: () => { throw new Error('blocked') }, setItem: () => {} })).toEqual(emptyMap(KNOWN_PLACES))
    const store = createMapStore({ getItem: () => null, setItem: () => { throw new Error('full') } })
    store.toggle('been', 'DXB')
    expect(store.getState().been).toEqual(['DXB'])
  })
})
