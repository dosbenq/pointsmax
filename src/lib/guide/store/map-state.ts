// The map's state as plain data: home, where you have been, where you want
// to go. How it is checked and how it is written to localStorage and to a
// share link. Pure: no React, no window. Its own key, separate from the
// wallet's (map-store.ts wraps this).

export const MAP_STORAGE_KEY = 'pm.map'
export const MAP_SHARE_PARAM = 'm'
const SHARE_VERSION = '1'

export interface MapState {
  /** Schema version. v2 will add memories without breaking v1 links. */
  v: 1
  /** A home city id (HOMES). */
  home: string
  /** Place ids, in the order they were marked. */
  been: string[]
  want: string[]
}

/** What the state needs to know about the data: which ids exist. */
export interface KnownPlaces {
  place(id: string): boolean
  home(id: string): boolean
  defaultHome: string
}

export const MAX_MARKS = 500
const ID = /^[A-Z]{3}$/

/** Turns anything (an older saved state, a hand-edited link) into a valid state. Never throws. */
export function sanitizeMap(raw: unknown, known: KnownPlaces): MapState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const list = (x: unknown): string[] => {
    if (!Array.isArray(x)) return []
    const seen = new Set<string>()
    for (const id of x) if (typeof id === 'string' && ID.test(id) && known.place(id)) seen.add(id)
    return [...seen].slice(0, MAX_MARKS)
  }
  const home = typeof r.home === 'string' && known.home(r.home) ? r.home : known.defaultHome
  return { v: 1, home, been: list(r.been), want: list(r.want) }
}

export function emptyMap(known: KnownPlaces): MapState {
  return { v: 1, home: known.defaultHome, been: [], want: [] }
}

export function isEmptyMap(s: MapState): boolean {
  return s.been.length === 0 && s.want.length === 0
}

// ---------------------------------------------------------------------------
// Share links, in the wallet's grammar
// ---------------------------------------------------------------------------
// /map?m=1~h:BOM~b:DXB.SIN.BKK~w:TYO.SYD
// Version first, then sections joined by "~": home ("h:"), been ("b:") and
// want to go ("w:"), each a "."-separated list of place ids. Only URL-safe
// characters. Sections this version does not know are ignored, so a later
// version can add some.

export function encodeMap(s: Pick<MapState, 'home' | 'been' | 'want'>): string {
  const parts = [SHARE_VERSION, `h:${s.home}`]
  if (s.been.length) parts.push(`b:${s.been.join('.')}`)
  if (s.want.length) parts.push(`w:${s.want.join('.')}`)
  return parts.join('~')
}

/** Reads a share string; anything unreadable gives null (the caller falls back). */
export function decodeMap(text: string | null | undefined, known: KnownPlaces): MapState | null {
  if (!text) return null
  const [version, ...sections] = text.split('~')
  if (version !== SHARE_VERSION) return null
  const raw: Record<string, unknown> = {}
  for (const section of sections) {
    const colon = section.indexOf(':')
    if (colon < 0) continue
    const key = section.slice(0, colon)
    const value = section.slice(colon + 1)
    if (key === 'h') raw.home = value
    else if (key === 'b') raw.been = value.split('.')
    else if (key === 'w') raw.want = value.split('.')
  }
  return sanitizeMap(raw, known)
}

/** "/map?m=..." for a share link (relative; prefix the origin when copying). */
export function mapShareHref(s: MapState): string {
  return `/map?${MAP_SHARE_PARAM}=${encodeMap(s)}`
}

/** Marks or unmarks a place. Been and want to go are independent (you can want to go back). */
export function toggleMark(s: MapState, kind: 'been' | 'want', id: string): MapState {
  const has = s[kind].includes(id)
  return { ...s, [kind]: has ? s[kind].filter((x) => x !== id) : [...s[kind], id] }
}
