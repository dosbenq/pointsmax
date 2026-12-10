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
} as const satisfies Record<string, GuideImage>

export type GuideImageKey = keyof typeof GUIDE_IMAGES
export const GUIDE_IMAGE_KEYS = Object.keys(GUIDE_IMAGES) as GuideImageKey[]

export function guideImage(key: string): GuideImage {
  return (GUIDE_IMAGES as Record<string, GuideImage>)[key] ?? GUIDE_IMAGES['wing-above-clouds']
}

// Photos for programme pages. Programmes come from the data, so any programme
// not listed here falls back to a photo for its kind.
const PROGRAM_IMAGES: Record<string, GuideImageKey> = {
  'air-india-maharaja-club': 'window-sunset',
  'singapore-airlines-krisflyer': 'singapore-marina',
  'marriott-bonvoy': 'maldives-villas',
  'accor-live-limitless': 'hotel-room',
}

const KIND_IMAGES: Record<ProgramKind, GuideImageKey> = {
  airline: 'wing-above-clouds',
  hotel: 'hotel-room',
}

export function programImage(program: Pick<Program, 'slug' | 'kind'>): GuideImage {
  return GUIDE_IMAGES[PROGRAM_IMAGES[program.slug] ?? KIND_IMAGES[program.kind]]
}
