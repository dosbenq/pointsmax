// American cities card payments name, with their state: "AUSTIN TX" is a
// place, "Austin" alone may be a person. Trips inside the US are found with
// these, and a shop's name is freed of them.

import type { Spot } from '../../geo/world'

const LIST =
  'New York,NY,40.71,-74.01|Brooklyn,NY,40.68,-73.94|Buffalo,NY,42.89,-78.88|Ithaca,NY,42.44,-76.5|Chicago,IL,41.88,-87.63|San Francisco,CA,37.77,-122.42|Oakland,CA,37.8,-122.27|Los Angeles,CA,34.05,-118.24|Santa Monica,CA,34.02,-118.49|San Diego,CA,32.72,-117.16|San Jose,CA,37.34,-121.89|Palo Alto,CA,37.44,-122.14|Sacramento,CA,38.58,-121.49|Napa,CA,38.3,-122.29|Palm Springs,CA,33.83,-116.55|Santa Barbara,CA,34.42,-119.7|Monterey,CA,36.6,-121.89|South Lake Tahoe,CA,38.94,-119.98|Yosemite,CA,37.75,-119.59|Las Vegas,NV,36.17,-115.14|Reno,NV,39.53,-119.81|Boston,MA,42.36,-71.06|Cambridge,MA,42.37,-71.11|Provincetown,MA,42.06,-70.18|Seattle,WA,47.61,-122.33|Spokane,WA,47.66,-117.43|Portland,OR,45.52,-122.68|Bend,OR,44.06,-121.32|Miami,FL,25.76,-80.19|Miami Beach,FL,25.79,-80.13|Orlando,FL,28.54,-81.38|Tampa,FL,27.95,-82.46|Key West,FL,24.56,-81.78|Jacksonville,FL,30.33,-81.66|Fort Lauderdale,FL,26.12,-80.14|Naples,FL,26.14,-81.79|Washington,DC,38.91,-77.04|Baltimore,MD,39.29,-76.61|Austin,TX,30.27,-97.74|Dallas,TX,32.78,-96.8|Houston,TX,29.76,-95.37|San Antonio,TX,29.42,-98.49|Fort Worth,TX,32.76,-97.33|Philadelphia,PA,39.95,-75.17|Pittsburgh,PA,40.44,-79.99|Honolulu,HI,21.31,-157.86|Kailua Kona,HI,19.64,-156|Lahaina,HI,20.87,-156.68|Anchorage,AK,61.22,-149.9|Juneau,AK,58.3,-134.42|Denver,CO,39.74,-104.99|Boulder,CO,40.01,-105.27|Aspen,CO,39.19,-106.82|Vail,CO,39.64,-106.37|Breckenridge,CO,39.48,-106.04|Salt Lake City,UT,40.76,-111.89|Park City,UT,40.65,-111.5|Moab,UT,38.57,-109.55|Phoenix,AZ,33.45,-112.07|Scottsdale,AZ,33.49,-111.93|Sedona,AZ,34.87,-111.76|Tucson,AZ,32.22,-110.97|Flagstaff,AZ,35.2,-111.65|Grand Canyon,AZ,36.05,-112.14|Santa Fe,NM,35.69,-105.94|Albuquerque,NM,35.08,-106.65|Jackson,WY,43.48,-110.76|Bozeman,MT,45.68,-111.04|Boise,ID,43.62,-116.2|Nashville,TN,36.16,-86.78|Memphis,TN,35.15,-90.05|Gatlinburg,TN,35.71,-83.51|New Orleans,LA,29.95,-90.07|Atlanta,GA,33.75,-84.39|Savannah,GA,32.08,-81.09|Charleston,SC,32.78,-79.93|Myrtle Beach,SC,33.69,-78.89|Charlotte,NC,35.23,-80.84|Raleigh,NC,35.78,-78.64|Durham,NC,35.99,-78.9|Asheville,NC,35.6,-82.55|Richmond,VA,37.54,-77.44|Williamsburg,VA,37.27,-76.71|Detroit,MI,42.33,-83.05|Ann Arbor,MI,42.28,-83.74|Traverse City,MI,44.76,-85.62|Minneapolis,MN,44.98,-93.27|St Paul,MN,44.95,-93.09|Milwaukee,WI,43.04,-87.91|Madison,WI,43.07,-89.4|Cleveland,OH,41.5,-81.69|Columbus,OH,39.96,-83|Cincinnati,OH,39.1,-84.51|Indianapolis,IN,39.77,-86.16|Louisville,KY,38.25,-85.76|St Louis,MO,38.63,-90.2|Kansas City,MO,39.1,-94.58|Omaha,NE,41.26,-95.93|Oklahoma City,OK,35.47,-97.52|Newport,RI,41.49,-71.31|Providence,RI,41.82,-71.41|Burlington,VT,44.48,-73.21|Stowe,VT,44.47,-72.69|Portland,ME,43.66,-70.26|Bar Harbor,ME,44.39,-68.2|Hoboken,NJ,40.74,-74.03|Jersey City,NJ,40.73,-74.08|Atlantic City,NJ,39.36,-74.42|New Haven,CT,41.31,-72.92'

export interface UsCity extends Spot {
  state: string
}

export const US_CITIES: UsCity[] = LIST.split('|').map((one) => {
  const [name, state, lat, lon] = one.split(',')
  return { id: `840:${name} ${state}`, name, state, isoN: '840', lat: Number(lat), lon: Number(lon) }
})

const STATES = 'AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY'
const byPlace = new Map(US_CITIES.map((c) => [`${c.name} ${c.state}`.toUpperCase(), c]))
// Cards print "ST LOUIS", "SAINT LOUIS", "NEW YORK CITY" and boroughs that are the same trip.
for (const [also, place] of [['SAINT LOUIS MO', 'ST LOUIS MO'], ['SAINT PAUL MN', 'ST PAUL MN'], ['NEW YORK CITY NY', 'NEW YORK NY'], ['MANHATTAN NY', 'NEW YORK NY'], ['QUEENS NY', 'NEW YORK NY'], ['KAILUA-KONA HI', 'KAILUA KONA HI'], ['WASHINGTON DC DC', 'WASHINGTON DC']]) byPlace.set(also, byPlace.get(place)!)

const AT_THE_END = new RegExp(`^(.*?)[\\s,]+(${STATES})(?:\\s+US(?:A)?)?(?:\\s+\\d{5}(?:-\\d{4})?)?\\s*$`, 'i')

/** A payment's text, the city it ends with when it is one we know, and the text without the place. `state`: it names an American state at all. */
export function placeAtEnd(text: string): { city: UsCity | null; state: string | null; rest: string } {
  const m = text.trim().match(AT_THE_END)
  // "PAYMENT TO MOM OK" is not Oklahoma: cards print places in capitals.
  if (!m || m[2] !== m[2].toUpperCase() || !m[1].trim()) return { city: null, state: null, rest: text.trim() }
  const words = m[1].trim().split(/\s+/)
  for (let n = Math.min(3, words.length - 1); n >= 1; n--) {
    const city = byPlace.get(`${words.slice(-n).join(' ')} ${m[2]}`.toUpperCase())
    if (city) return { city, state: m[2], rest: words.slice(0, -n).join(' ') }
  }
  return { city: null, state: m[2], rest: m[1].trim() }
}
