// The places on the map and the homes a visitor can choose. Plain data (no
// 'use client'), so server components get the values.
//
// Ids are IATA metropolitan or city codes (LON, NYC, TYO...): short, stable,
// how travellers already name places, and compact in a share link.
// Coordinates are city centres (WGS84 degrees). isoN is the ISO 3166-1
// numeric code of the country, the id of its shape in public/geo/countries.json
// (for the "been" tint). airports are the codes an award search will use later.

export type RegionId = 'west-asia' | 'south-asia' | 'south-east-asia' | 'east-asia' | 'central-asia' | 'europe' | 'africa' | 'oceania' | 'americas'

export interface Place {
  id: string
  name: string
  country: string
  iso2: string
  isoN: string
  lat: number
  lon: number
  airports: string[]
  region: RegionId
}

export interface Home {
  id: string
  name: string
  lat: number
  lon: number
}

/** The list's groups, in the order a traveller from India meets them: near first. */
export const REGIONS: { id: RegionId; name: string }[] = [
  { id: 'south-asia', name: 'South Asia' },
  { id: 'west-asia', name: 'The Gulf and West Asia' },
  { id: 'south-east-asia', name: 'South-East Asia' },
  { id: 'east-asia', name: 'East Asia' },
  { id: 'central-asia', name: 'Central Asia and the Caucasus' },
  { id: 'africa', name: 'Africa and the Indian Ocean' },
  { id: 'europe', name: 'Europe' },
  { id: 'oceania', name: 'Australia and New Zealand' },
  { id: 'americas', name: 'North America' },
]

/** Home cities, by name. Delhi is the default. */
export const HOMES: Home[] = [
  { id: 'AMD', name: 'Ahmedabad', lat: 23.0225, lon: 72.5714 },
  { id: 'BLR', name: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  { id: 'MAA', name: 'Chennai', lat: 13.0827, lon: 80.2707 },
  { id: 'DEL', name: 'Delhi', lat: 28.6139, lon: 77.209 },
  { id: 'HYD', name: 'Hyderabad', lat: 17.385, lon: 78.4867 },
  { id: 'COK', name: 'Kochi', lat: 9.9312, lon: 76.2673 },
  { id: 'CCU', name: 'Kolkata', lat: 22.5726, lon: 88.3639 },
  { id: 'BOM', name: 'Mumbai', lat: 19.076, lon: 72.8777 },
  { id: 'PNQ', name: 'Pune', lat: 18.5204, lon: 73.8567 },
]
export const DEFAULT_HOME = 'DEL'

const p = (id: string, name: string, country: string, iso2: string, isoN: string, lat: number, lon: number, airports: string[], region: RegionId): Place => ({ id, name, country, iso2, isoN, lat, lon, airports, region })

/** Where Indian travellers fly: the short-haul favourites, the Gulf, and the long-haul cities with direct flights from India. */
export const PLACES: Place[] = [
  p('KTM', 'Kathmandu', 'Nepal', 'NP', '524', 27.7172, 85.324, ['KTM'], 'south-asia'),
  p('PBH', 'Paro', 'Bhutan', 'BT', '064', 27.4305, 89.4133, ['PBH'], 'south-asia'),
  p('DAC', 'Dhaka', 'Bangladesh', 'BD', '050', 23.8103, 90.4125, ['DAC'], 'south-asia'),
  p('CMB', 'Colombo', 'Sri Lanka', 'LK', '144', 6.9271, 79.8612, ['CMB'], 'south-asia'),
  p('MLE', 'Malé', 'Maldives', 'MV', '462', 4.1755, 73.5093, ['MLE'], 'south-asia'),

  p('MCT', 'Muscat', 'Oman', 'OM', '512', 23.588, 58.3829, ['MCT'], 'west-asia'),
  p('DXB', 'Dubai', 'United Arab Emirates', 'AE', '784', 25.2048, 55.2708, ['DXB', 'DWC'], 'west-asia'),
  p('AUH', 'Abu Dhabi', 'United Arab Emirates', 'AE', '784', 24.4539, 54.3773, ['AUH'], 'west-asia'),
  p('DOH', 'Doha', 'Qatar', 'QA', '634', 25.2854, 51.531, ['DOH'], 'west-asia'),
  p('BAH', 'Bahrain', 'Bahrain', 'BH', '048', 26.2285, 50.586, ['BAH'], 'west-asia'),
  p('KWI', 'Kuwait City', 'Kuwait', 'KW', '414', 29.3759, 47.9774, ['KWI'], 'west-asia'),
  p('RUH', 'Riyadh', 'Saudi Arabia', 'SA', '682', 24.7136, 46.6753, ['RUH'], 'west-asia'),
  p('JED', 'Jeddah', 'Saudi Arabia', 'SA', '682', 21.4858, 39.1925, ['JED'], 'west-asia'),
  p('IST', 'Istanbul', 'Türkiye', 'TR', '792', 41.0082, 28.9784, ['IST', 'SAW'], 'west-asia'),

  p('BKK', 'Bangkok', 'Thailand', 'TH', '764', 13.7563, 100.5018, ['BKK', 'DMK'], 'south-east-asia'),
  p('HKT', 'Phuket', 'Thailand', 'TH', '764', 7.8804, 98.3923, ['HKT'], 'south-east-asia'),
  p('KUL', 'Kuala Lumpur', 'Malaysia', 'MY', '458', 3.139, 101.6869, ['KUL'], 'south-east-asia'),
  p('SIN', 'Singapore', 'Singapore', 'SG', '702', 1.3521, 103.8198, ['SIN'], 'south-east-asia'),
  p('HAN', 'Hanoi', 'Vietnam', 'VN', '704', 21.0278, 105.8342, ['HAN'], 'south-east-asia'),
  p('SGN', 'Ho Chi Minh City', 'Vietnam', 'VN', '704', 10.8231, 106.6297, ['SGN'], 'south-east-asia'),
  p('DPS', 'Bali', 'Indonesia', 'ID', '360', -8.65, 115.2167, ['DPS'], 'south-east-asia'),

  p('HKG', 'Hong Kong', 'Hong Kong', 'HK', '344', 22.3193, 114.1694, ['HKG'], 'east-asia'),
  p('SEL', 'Seoul', 'South Korea', 'KR', '410', 37.5665, 126.978, ['ICN', 'GMP'], 'east-asia'),
  p('TYO', 'Tokyo', 'Japan', 'JP', '392', 35.6762, 139.6503, ['NRT', 'HND'], 'east-asia'),

  p('ALA', 'Almaty', 'Kazakhstan', 'KZ', '398', 43.222, 76.8512, ['ALA'], 'central-asia'),
  p('TBS', 'Tbilisi', 'Georgia', 'GE', '268', 41.7151, 44.8271, ['TBS'], 'central-asia'),
  p('BAK', 'Baku', 'Azerbaijan', 'AZ', '031', 40.4093, 49.8671, ['GYD'], 'central-asia'),

  p('SEZ', 'Seychelles', 'Seychelles', 'SC', '690', -4.6191, 55.4513, ['SEZ'], 'africa'),
  p('MRU', 'Mauritius', 'Mauritius', 'MU', '480', -20.1609, 57.5012, ['MRU'], 'africa'),
  p('NBO', 'Nairobi', 'Kenya', 'KE', '404', -1.2921, 36.8219, ['NBO'], 'africa'),
  p('CAI', 'Cairo', 'Egypt', 'EG', '818', 30.0444, 31.2357, ['CAI'], 'africa'),
  p('JNB', 'Johannesburg', 'South Africa', 'ZA', '710', -26.2041, 28.0473, ['JNB'], 'africa'),

  p('HEL', 'Helsinki', 'Finland', 'FI', '246', 60.1699, 24.9384, ['HEL'], 'europe'),
  p('VIE', 'Vienna', 'Austria', 'AT', '040', 48.2082, 16.3738, ['VIE'], 'europe'),
  p('ROM', 'Rome', 'Italy', 'IT', '380', 41.9028, 12.4964, ['FCO', 'CIA'], 'europe'),
  p('MUC', 'Munich', 'Germany', 'DE', '276', 48.1351, 11.582, ['MUC'], 'europe'),
  p('ZRH', 'Zurich', 'Switzerland', 'CH', '756', 47.3769, 8.5417, ['ZRH'], 'europe'),
  p('FRA', 'Frankfurt', 'Germany', 'DE', '276', 50.1109, 8.6821, ['FRA'], 'europe'),
  p('AMS', 'Amsterdam', 'Netherlands', 'NL', '528', 52.3676, 4.9041, ['AMS'], 'europe'),
  p('PAR', 'Paris', 'France', 'FR', '250', 48.8566, 2.3522, ['CDG', 'ORY'], 'europe'),
  p('BCN', 'Barcelona', 'Spain', 'ES', '724', 41.3874, 2.1686, ['BCN'], 'europe'),
  p('LON', 'London', 'United Kingdom', 'GB', '826', 51.5074, -0.1278, ['LHR', 'LGW', 'STN', 'LCY', 'LTN'], 'europe'),

  p('SYD', 'Sydney', 'Australia', 'AU', '036', -33.8688, 151.2093, ['SYD'], 'oceania'),
  p('MEL', 'Melbourne', 'Australia', 'AU', '036', -37.8136, 144.9631, ['MEL'], 'oceania'),
  p('AKL', 'Auckland', 'New Zealand', 'NZ', '554', -36.8485, 174.7633, ['AKL'], 'oceania'),

  p('NYC', 'New York', 'United States', 'US', '840', 40.7128, -74.006, ['JFK', 'EWR', 'LGA'], 'americas'),
  p('CHI', 'Chicago', 'United States', 'US', '840', 41.8781, -87.6298, ['ORD', 'MDW'], 'americas'),
  p('SFO', 'San Francisco', 'United States', 'US', '840', 37.7749, -122.4194, ['SFO'], 'americas'),
  p('YTO', 'Toronto', 'Canada', 'CA', '124', 43.6532, -79.3832, ['YYZ'], 'americas'),
  p('YVR', 'Vancouver', 'Canada', 'CA', '124', 49.2827, -123.1207, ['YVR'], 'americas'),
]

export const placeById = new Map(PLACES.map((x) => [x.id, x]))
export const homeById = new Map(HOMES.map((x) => [x.id, x]))
export const homeOf = (id: string): Home => homeById.get(id) ?? homeById.get(DEFAULT_HOME)!

/** For the map store's sanitiser (src/lib/guide/store/map-state.ts). */
export const KNOWN_PLACES = {
  place: (id: string) => placeById.has(id),
  home: (id: string) => homeById.has(id),
  defaultHome: DEFAULT_HOME,
}
