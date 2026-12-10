// The guide's photo library. Files live in public/images/guide/ and every one
// is listed with its source and licence in public/images/guide/credits.json.

import type { Program, ProgramKind } from './types'

export interface GuideImage {
  src: string
  width: number
  height: number
  alt: string
  /** CSS object-position, to keep the subject in frame when cropped. */
  focus?: string
}

export const GUIDE_IMAGES = {
  'golden-clouds': {
    src: '/images/guide/golden-clouds.webp', width: 1400, height: 2100,
    alt: 'An aircraft wing above clouds lit gold by the setting sun', focus: '50% 40%',
  },
  'window-sunset': {
    src: '/images/guide/window-sunset.webp', width: 2000, height: 1125,
    alt: 'Sunset seen through an aircraft window, the wing catching the light', focus: '45% 50%',
  },
  'wing-above-clouds': {
    src: '/images/guide/wing-above-clouds.webp', width: 1800, height: 1196,
    alt: 'An aircraft wing over a bright sea of clouds', focus: '50% 50%',
  },
  'gate-at-dusk': {
    src: '/images/guide/gate-at-dusk.webp', width: 1800, height: 1200,
    alt: 'An aircraft parked at a gate under an evening sky', focus: '60% 55%',
  },
  'traveller-silhouette': {
    src: '/images/guide/traveller-silhouette.webp', width: 1600, height: 2000,
    alt: 'A traveller with a suitcase watching a plane take off at sunset', focus: '50% 50%',
  },
  'card-and-laptop': {
    src: '/images/guide/card-and-laptop.webp', width: 1600, height: 1067,
    alt: 'A hand holding a payment card beside a laptop', focus: '60% 40%',
  },
  'airport-lounge': {
    src: '/images/guide/airport-lounge.webp', width: 1600, height: 1067,
    alt: 'A traveller resting in an airport lounge as a plane climbs outside', focus: '50% 50%',
  },
  'dubai-skyline': {
    src: '/images/guide/dubai-skyline.webp', width: 1600, height: 1067,
    alt: 'The Dubai skyline in warm evening haze', focus: '50% 40%',
  },
  'singapore-marina': {
    src: '/images/guide/singapore-marina.webp', width: 1600, height: 1234,
    alt: 'Marina Bay in Singapore from the air', focus: '50% 45%',
  },
  'maldives-villas': {
    src: '/images/guide/maldives-villas.webp', width: 1600, height: 1200,
    alt: 'Water villas over a turquoise lagoon in the Maldives', focus: '50% 50%',
  },
  'hotel-room': {
    src: '/images/guide/hotel-room.webp', width: 1600, height: 1067,
    alt: 'A hotel room in soft morning light', focus: '50% 50%',
  },
  'abu-dhabi-mosque': {
    src: '/images/guide/abu-dhabi-mosque.webp', width: 1600, height: 1067,
    alt: 'The Sheikh Zayed Grand Mosque in Abu Dhabi reflected at dusk', focus: '50% 50%',
  },
  'amber-fort': {
    src: '/images/guide/amber-fort.webp', width: 1200, height: 2134,
    alt: 'The walls and ramparts of Amber Fort near Jaipur in golden light', focus: '50% 40%',
  },
  'burj-al-arab': {
    src: '/images/guide/burj-al-arab.webp', width: 1200, height: 1800,
    alt: 'The Burj Al Arab on its island off the Dubai coast, from the air', focus: '50% 55%',
  },
  'cabin-aisle': {
    src: '/images/guide/cabin-aisle.webp', width: 1200, height: 1800,
    alt: 'The aisle of an aircraft cabin, passengers in their seats', focus: '50% 50%',
  },
  'classic-hotel-room': {
    src: '/images/guide/classic-hotel-room.webp', width: 1600, height: 1200,
    alt: 'A classic hotel bedroom with a sofa and lamps', focus: '50% 55%',
  },
  'cliff-resort-pool': {
    src: '/images/guide/cliff-resort-pool.webp', width: 1600, height: 1067,
    alt: 'A clifftop resort pool above the sea', focus: '50% 50%',
  },
  'departures-board': {
    src: '/images/guide/departures-board.webp', width: 1600, height: 1067,
    alt: 'A traveller looking up at an airport departures board', focus: '50% 40%',
  },
  'gateway-of-india': {
    src: '/images/guide/gateway-of-india.webp', width: 1200, height: 1600,
    alt: 'The Gateway of India in Mumbai at sunset, crowds on the waterfront', focus: '50% 45%',
  },
  'goa-beach': {
    src: '/images/guide/goa-beach.webp', width: 1600, height: 1200,
    alt: 'A palm-lined beach and turquoise water in Goa', focus: '50% 50%',
  },
  'ha-long-bay': {
    src: '/images/guide/ha-long-bay.webp', width: 1600, height: 1067,
    alt: 'Limestone islands and boats in Ha Long Bay, Vietnam', focus: '50% 50%',
  },
  'helsinki': {
    src: '/images/guide/helsinki.webp', width: 1600, height: 1067,
    alt: 'Helsinki Cathedral above the harbour front', focus: '50% 45%',
  },
  'hong-kong-night': {
    src: '/images/guide/hong-kong-night.webp', width: 1600, height: 1000,
    alt: 'The harbour and skyline of Hong Kong at dusk from the Peak', focus: '50% 50%',
  },
  'india-gate': {
    src: '/images/guide/india-gate.webp', width: 1600, height: 1067,
    alt: 'India Gate in New Delhi under a pink evening sky', focus: '50% 55%',
  },
  'istanbul-mosque': {
    src: '/images/guide/istanbul-mosque.webp', width: 1600, height: 1114,
    alt: 'The Blue Mosque in Istanbul and its minarets', focus: '50% 50%',
  },
  'jewel-changi': {
    src: '/images/guide/jewel-changi.webp', width: 1200, height: 1800,
    alt: 'The indoor waterfall under the glass dome at Jewel, Changi Airport', focus: '50% 50%',
  },
  'jungle-resort-pool': {
    src: '/images/guide/jungle-resort-pool.webp', width: 1600, height: 1067,
    alt: 'A resort pool among palms and green hills', focus: '50% 55%',
  },
  'kerala-backwaters': {
    src: '/images/guide/kerala-backwaters.webp', width: 1600, height: 900,
    alt: 'A houseboat on the Kerala backwaters between coconut palms', focus: '55% 55%',
  },
  'kuala-lumpur': {
    src: '/images/guide/kuala-lumpur.webp', width: 1600, height: 1075,
    alt: 'The Petronas Towers and Kuala Lumpur skyline at dusk', focus: '50% 40%',
  },
  'london-thames': {
    src: '/images/guide/london-thames.webp', width: 1600, height: 1067,
    alt: 'The Thames winding through London from the air', focus: '50% 55%',
  },
  'london-westminster': {
    src: '/images/guide/london-westminster.webp', width: 1600, height: 1068,
    alt: 'Big Ben and Westminster Bridge over the Thames', focus: '35% 45%',
  },
  'mountain-view-bed': {
    src: '/images/guide/mountain-view-bed.webp', width: 1600, height: 1067,
    alt: 'A bed on a wooden deck above a mountain valley', focus: '55% 60%',
  },
  'paris-bridge': {
    src: '/images/guide/paris-bridge.webp', width: 1600, height: 1132,
    alt: 'Lamps on Pont Alexandre III in Paris at dusk', focus: '40% 50%',
  },
  'paris-eiffel': {
    src: '/images/guide/paris-eiffel.webp', width: 1600, height: 1064,
    alt: 'The Eiffel Tower over the Seine at dusk', focus: '50% 50%',
  },
  'plane-at-gate-sunrise': {
    src: '/images/guide/plane-at-gate-sunrise.webp', width: 1600, height: 1068,
    alt: 'An airliner at the gate as the sun rises behind it', focus: '55% 50%',
  },
  'plane-at-terminal': {
    src: '/images/guide/plane-at-terminal.webp', width: 1600, height: 1067,
    alt: 'An airliner parked nose-on in front of a terminal', focus: '50% 55%',
  },
  'pool-reflection': {
    src: '/images/guide/pool-reflection.webp', width: 1600, height: 1600,
    alt: 'A hotel pool at dusk reflecting the sky and the building', focus: '50% 50%',
  },
  'resort-pool-dusk': {
    src: '/images/guide/resort-pool-dusk.webp', width: 1600, height: 1067,
    alt: 'A resort pool lit up at dusk', focus: '50% 60%',
  },
  'runway-landing': {
    src: '/images/guide/runway-landing.webp', width: 1600, height: 1067,
    alt: 'An airliner coming in to land over runway lights', focus: '50% 40%',
  },
  'san-francisco-bridge': {
    src: '/images/guide/san-francisco-bridge.webp', width: 1600, height: 900,
    alt: 'The Golden Gate Bridge over San Francisco Bay', focus: '40% 50%',
  },
  'sydney-harbour': {
    src: '/images/guide/sydney-harbour.webp', width: 1600, height: 1067,
    alt: 'Sydney Harbour with the Opera House and city skyline', focus: '50% 50%',
  },
  'taj-mahal': {
    src: '/images/guide/taj-mahal.webp', width: 1600, height: 1067,
    alt: 'The Taj Mahal reflected in the long garden pool', focus: '50% 45%',
  },
  'takeoff-pink-sky': {
    src: '/images/guide/takeoff-pink-sky.webp', width: 1600, height: 900,
    alt: 'An airliner climbing away into a pink evening sky', focus: '50% 50%',
  },
  'thai-temple': {
    src: '/images/guide/thai-temple.webp', width: 1600, height: 1067,
    alt: 'Gilded temple spires in Thailand under a blue sky', focus: '50% 40%',
  },
  'tokyo-street': {
    src: '/images/guide/tokyo-street.webp', width: 1600, height: 1038,
    alt: 'A neon-lit shopping street in Tokyo', focus: '50% 50%',
  },
  'toronto-aerial': {
    src: '/images/guide/toronto-aerial.webp', width: 1200, height: 1500,
    alt: 'Toronto from the air at sunrise, the CN Tower above the waterfront', focus: '55% 40%',
  },
  'travel-map': {
    src: '/images/guide/travel-map.webp', width: 1600, height: 1264,
    alt: 'A paper map with a notebook, camera and bag laid out for a trip', focus: '50% 50%',
  },
  'warm-hotel-room': {
    src: '/images/guide/warm-hotel-room.webp', width: 1600, height: 1067,
    alt: 'A hotel room in warm evening light', focus: '55% 60%',
  },
} as const satisfies Record<string, GuideImage>

export type GuideImageKey = keyof typeof GUIDE_IMAGES
export const GUIDE_IMAGE_KEYS = Object.keys(GUIDE_IMAGES) as GuideImageKey[]

export function guideImage(key: string): GuideImage {
  return (GUIDE_IMAGES as Record<string, GuideImage>)[key] ?? GUIDE_IMAGES['wing-above-clouds']
}

// One photo per programme, chosen for the airline's home city or the hotel
// group's character, and never the same photo twice, so neighbouring rows on
// the programmes list always differ. A test checks every programme in the
// registry has its own entry. New programmes fall back to a photo for their kind.
export const PROGRAM_IMAGES: Record<string, GuideImageKey> = {
  // Airlines
  'air-arabia-airrewards': 'gate-at-dusk',
  'air-canada-aeroplan': 'toronto-aerial',
  'air-india-maharaja-club': 'india-gate',
  'airasia-rewards': 'kuala-lumpur',
  'avianca-lifemiles': 'takeoff-pink-sky',
  'british-airways-club': 'london-westminster',
  'cathay-asia-miles': 'hong-kong-night',
  'emirates-skywards': 'dubai-skyline',
  'ethiopian-shebamiles': 'runway-landing',
  'etihad-guest': 'abu-dhabi-mosque',
  'finnair-plus': 'helsinki',
  'flying-blue': 'paris-eiffel',
  'indigo-bluchip': 'gateway-of-india',
  'jal-mileage-bank': 'tokyo-street',
  'miles-and-more': 'departures-board',
  'qantas-frequent-flyer': 'sydney-harbour',
  'qatar-privilege-club': 'plane-at-gate-sunrise',
  'saudia-alfursan': 'plane-at-terminal',
  'singapore-krisflyer': 'singapore-marina',
  'spicejet-spiceclub': 'goa-beach',
  'thai-royal-orchid-plus': 'thai-temple',
  'turkish-miles-smiles': 'istanbul-mosque',
  'united-mileageplus': 'san-francisco-bridge',
  'vietnam-lotusmiles': 'ha-long-bay',
  'virgin-atlantic-flying-club': 'london-thames',
  // Hotels
  'all-accor': 'paris-bridge',
  'club-itc': 'amber-fort',
  'hilton-honors': 'resort-pool-dusk',
  'ihg-one-rewards': 'classic-hotel-room',
  'jumeirah-one': 'burj-al-arab',
  'marriott-bonvoy': 'maldives-villas',
  'orchid-rewards': 'kerala-backwaters',
  'postcard-sunshine-club': 'mountain-view-bed',
  'radisson-rewards': 'warm-hotel-room',
  'shangri-la-circle': 'jungle-resort-pool',
  'wyndham-rewards': 'pool-reflection',
}

const KIND_IMAGES: Record<ProgramKind, GuideImageKey> = {
  airline: 'wing-above-clouds',
  hotel: 'hotel-room',
}

export function programImage(program: Pick<Program, 'slug' | 'kind'>): GuideImage {
  return GUIDE_IMAGES[PROGRAM_IMAGES[program.slug] ?? KIND_IMAGES[program.kind]]
}
