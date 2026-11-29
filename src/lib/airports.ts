// ============================================================
// Airports and multi-airport cities, for the From/To fields.
// Airport data: src/data/airports.json, built from OurAirports (public
// domain) by scripts/airports/build-airports.mjs. City groups use IATA
// metropolitan-area codes, so a search for NYC covers JFK, LGA and EWR.
// ============================================================

/** [iata, name, city, country (ISO 3166-1 alpha-2), 1 if a large airport] */
export type AirportRow = [string, string, string, string, number]

export type CityGroup = { code: string; city: string; country: string; members: string[] }

export type PlaceOption = {
  kind: 'city' | 'airport'
  code: string
  title: string
  subtitle: string
  country: string
  /** Airports covered: the members for a city, the airport itself otherwise. */
  airports: string[]
}

// IATA metropolitan-area codes (distinct from any member airport's code).
export const CITY_GROUPS: CityGroup[] = [
  { code: 'NYC', city: 'New York', country: 'US', members: ['JFK', 'EWR', 'LGA'] },
  { code: 'LON', city: 'London', country: 'GB', members: ['LHR', 'LGW', 'LCY', 'STN', 'LTN', 'SEN'] },
  { code: 'PAR', city: 'Paris', country: 'FR', members: ['CDG', 'ORY'] },
  { code: 'TYO', city: 'Tokyo', country: 'JP', members: ['HND', 'NRT'] },
  { code: 'OSA', city: 'Osaka', country: 'JP', members: ['KIX', 'ITM'] },
  { code: 'SEL', city: 'Seoul', country: 'KR', members: ['ICN', 'GMP'] },
  { code: 'BJS', city: 'Beijing', country: 'CN', members: ['PEK', 'PKX'] },
  { code: 'CHI', city: 'Chicago', country: 'US', members: ['ORD', 'MDW'] },
  { code: 'WAS', city: 'Washington', country: 'US', members: ['IAD', 'DCA', 'BWI'] },
  { code: 'MIL', city: 'Milan', country: 'IT', members: ['MXP', 'LIN', 'BGY'] },
  { code: 'ROM', city: 'Rome', country: 'IT', members: ['FCO', 'CIA'] },
  { code: 'STO', city: 'Stockholm', country: 'SE', members: ['ARN', 'BMA'] },
  { code: 'MOW', city: 'Moscow', country: 'RU', members: ['SVO', 'DME', 'VKO'] },
  { code: 'YTO', city: 'Toronto', country: 'CA', members: ['YYZ', 'YTZ'] },
  { code: 'SAO', city: 'São Paulo', country: 'BR', members: ['GRU', 'CGH', 'VCP'] },
  { code: 'RIO', city: 'Rio de Janeiro', country: 'BR', members: ['GIG', 'SDU'] },
  { code: 'BUE', city: 'Buenos Aires', country: 'AR', members: ['EZE', 'AEP'] },
  { code: 'JKT', city: 'Jakarta', country: 'ID', members: ['CGK', 'HLP'] },
]

// Other names people type for a city (old names, local spellings).
const ALIASES: Record<string, string> = {
  bombay: 'mumbai',
  bangalore: 'bengaluru',
  bengaluru: 'bangalore',
  madras: 'chennai',
  calcutta: 'kolkata',
  gurugram: 'delhi',
  gurgaon: 'delhi',
  noida: 'delhi',
}

export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function scoreText(query: string, text: string, prefixScore: number, containsScore: number): number {
  const value = normalize(text)
  if (!value) return 0
  if (value === query) return prefixScore + 5
  if (value.startsWith(query)) return prefixScore
  if (value.split(' ').some((word) => word.startsWith(query))) return prefixScore - 5
  if (value.includes(query)) return containsScore
  return 0
}

/** Best matches for what someone typed: cities first when the city matches, then airports. */
export function searchPlaces(input: string, airports: AirportRow[], limit = 8): PlaceOption[] {
  const raw = normalize(input)
  if (!raw) return []
  const queries = ALIASES[raw] ? [raw, ALIASES[raw]] : [raw]
  const best = (text: string, prefix: number, contains: number) => Math.max(...queries.map((q) => scoreText(q, text, prefix, contains)))
  const code = raw.toUpperCase()
  const byCode = new Map(airports.map((row) => [row[0], row]))
  const scored: Array<{ score: number; option: PlaceOption }> = []

  for (const group of CITY_GROUPS) {
    const score = Math.max(group.code === code ? 100 : 0, best(group.city, 92, 60))
    if (score > 0) {
      scored.push({
        score,
        option: {
          kind: 'city',
          code: group.code,
          title: `${group.city} (all airports)`,
          subtitle: group.members.filter((m) => byCode.has(m)).join(' · '),
          country: group.country,
          airports: group.members.filter((m) => byCode.has(m)),
        },
      })
    }
  }

  for (const [iata, name, city, country, large] of airports) {
    const score = Math.max(
      iata === code ? 97 : 0,
      best(city, 85, 50),
      best(name, 75, 40),
    )
    if (score > 0) {
      scored.push({
        score: score + (large ? 3 : 0),
        option: { kind: 'airport', code: iata, title: city || name, subtitle: `${iata} · ${name}`, country, airports: [iata] },
      })
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.option.title.localeCompare(b.option.title))
    .slice(0, limit)
    .map((entry) => entry.option)
}

/** The place for a code (an airport or a city group), for showing a chosen value. */
export function findPlace(code: string, airports: AirportRow[]): PlaceOption | null {
  const upper = code.toUpperCase()
  const group = CITY_GROUPS.find((g) => g.code === upper)
  if (group) return searchPlaces(group.code, airports, 1)[0] ?? null
  const row = airports.find((r) => r[0] === upper)
  return row ? { kind: 'airport', code: row[0], title: row[2] || row[1], subtitle: `${row[0]} · ${row[1]}`, country: row[3], airports: [row[0]] } : null
}

/** Airports a code covers: the members of a city group, or just the airport. */
export function airportsFor(code: string): string[] {
  const group = CITY_GROUPS.find((g) => g.code === code.toUpperCase())
  return group ? [...group.members] : [code.toUpperCase()]
}

/** Load the airport list (about 4,000 rows); loaded on demand in the browser. */
export async function loadAirports(): Promise<AirportRow[]> {
  const data = (await import('@/data/airports.json')).default as unknown as { airports: AirportRow[] }
  return data.airports
}
