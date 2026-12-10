import { walletLayout, type Rect, type WalletLayout } from './geometry'

export type WalletMaterialId = 'tan-leather' | 'black-saffiano' | 'walnut-tray' | 'marble-stand' | 'aubergine-travel'

export interface WalletMaterial {
  id: WalletMaterialId
  /** Short name for the switcher. */
  name: string
  /** One line for a tooltip or screen readers. */
  description: string
  /** How cards are held: tucked in leather pocket rows, on the ledges of a tray, or in brass rails on a wall. */
  holds: 'pockets' | 'tray' | 'stand'
  /** Main colours, for UI that wants to match (switcher, share page, theme-color). */
  palette: { ground: string; object: string; edge: string; accent: string; ink: string }
  /** Which surface the scene sits best on, for text around it. */
  surface: 'paper' | 'night'
  /** Key light: azimuth in degrees (0 = from the top, 270 = from the left) and elevation. Same for every material. */
  light: { azimuth: number; elevation: number }
  /** Texture tiles used (public paths). */
  textures: string[]
  /** The baked backdrop that carries the scene's light (public path). */
  backdrop: string
  /** A 1200 x 630 poster of this material holding four example cards (Open Graph, sharing). WebP beside it. */
  poster: string
}

const LIGHT = { azimuth: 315, elevation: 48 }

/** The five wallet materials, in switcher order. */
export const walletMaterials: Record<WalletMaterialId, WalletMaterial> = {
  'tan-leather': {
    id: 'tan-leather',
    backdrop: '/art/wallet/bg-tan-leather.webp',
    poster: '/art/wallet/poster-tan-leather.jpg',
    name: 'Tan leather',
    description: 'A full-grain tan leather card organiser with cream stitching, on a dark oak desk.',
    holds: 'pockets',
    palette: { ground: '#2B211A', object: '#A9652F', edge: '#5C3115', accent: '#E9D3A8', ink: '#F7F2EA' },
    surface: 'night',
    light: LIGHT,
    textures: ['/art/wallet/tex-leather.webp', '/art/wallet/tex-walnut.webp'],
  },
  'black-saffiano': {
    id: 'black-saffiano',
    backdrop: '/art/wallet/bg-black-saffiano.webp',
    poster: '/art/wallet/poster-black-saffiano.jpg',
    name: 'Black saffiano',
    description: 'A black cross-grain card holder with terracotta painted edges, on warm stone.',
    holds: 'pockets',
    palette: { ground: '#D8CDBD', object: '#1C1A1B', edge: '#A13F1D', accent: '#8C8680', ink: '#1E1A16' },
    surface: 'paper',
    light: LIGHT,
    textures: ['/art/wallet/tex-saffiano.webp', '/art/wallet/tex-plaster.webp'],
  },
  'walnut-tray': {
    id: 'walnut-tray',
    backdrop: '/art/wallet/bg-walnut-tray.webp',
    poster: '/art/wallet/poster-walnut-tray.jpg',
    name: 'Walnut and brass',
    description: 'A walnut valet tray with ledges and a brushed brass rim, on a linen desk.',
    holds: 'tray',
    palette: { ground: '#E6DCCB', object: '#5A3A24', edge: '#C9A25E', accent: '#E8C98A', ink: '#1E1A16' },
    surface: 'paper',
    light: LIGHT,
    textures: ['/art/wallet/tex-walnut.webp', '/art/wallet/tex-brushed.webp', '/art/wallet/tex-plaster.webp'],
  },
  'marble-stand': {
    id: 'marble-stand',
    backdrop: '/art/wallet/bg-marble-stand.webp',
    poster: '/art/wallet/poster-marble-stand.jpg',
    name: 'Marble and brass',
    description: 'Cards in brass rails on a veined marble wall, in daylight.',
    holds: 'stand',
    palette: { ground: '#ECE8E2', object: '#C9A25E', edge: '#8C6A2E', accent: '#9A948C', ink: '#1E1A16' },
    surface: 'paper',
    light: LIGHT,
    textures: ['/art/wallet/tex-marble.webp', '/art/wallet/tex-brushed.webp'],
  },
  'aubergine-travel': {
    id: 'aubergine-travel',
    backdrop: '/art/wallet/bg-aubergine-travel.webp',
    poster: '/art/wallet/poster-aubergine-travel.jpg',
    name: 'Aubergine travel',
    description: 'An aubergine pebbled-leather travel wallet with amber stitching, at dusk.',
    holds: 'pockets',
    palette: { ground: '#14110E', object: '#4A2140', edge: '#2A1024', accent: '#E9B872', ink: '#F7F2EA' },
    surface: 'night',
    light: LIGHT,
    textures: ['/art/wallet/tex-leather.webp'],
  },
}

export const WALLET_MATERIAL_IDS = Object.keys(walletMaterials) as WalletMaterialId[]

/** One drawn piece of a scene (a panel, a row lip, a contact shadow, a ghost slot), placed per breakpoint. */
export interface ScenePart {
  key: string
  /** Part type, used as a class modifier: pma-wpart--<part>. */
  part: 'panel' | 'lip' | 'contact' | 'ghost'
  /** Stacking order per breakpoint (a card's row can differ between them). */
  z: { wide: number; narrow: number }
  wide: Rect | null
  narrow: Rect | null
}

type RawPart = Omit<ScenePart, 'wide' | 'narrow' | 'z'> & { rect: Rect; z: number }

function partsFor(m: WalletMaterial, layout: WalletLayout, empty: boolean): RawPart[] {
  const out: RawPart[] = []
  if (m.holds !== 'stand') out.push({ key: 'panel', part: 'panel', z: 1, rect: layout.grid })
  layout.rows.forEach((row, r) => {
    out.push({ key: `lip-${r}`, part: 'lip', z: 12 + 4 * r, rect: row.lip })
  })
  layout.slots.forEach((s, i) => {
    if (!empty) {
      // A soft shadow where the card meets the lip, across the middle of the card.
      out.push({ key: `contact-${i}`, part: 'contact', z: s.z + 1, rect: { x: s.x + s.w * 0.08, y: s.lipY - s.h * 0.1, w: s.w * 0.84, h: s.h * 0.12 } })
    }
  })
  // Ghost slots: every slot when empty, and the free places in a part-filled last row.
  const last = layout.rows[layout.rows.length - 1]
  const perRow = layout.rows[0]?.slots.length ?? 0
  if (empty) {
    layout.slots.forEach((s, i) => out.push({ key: `ghost-${i}`, part: 'ghost', z: s.z, rect: { x: s.x, y: s.y, w: s.w, h: s.h } }))
  } else if (last && perRow > last.slots.length && layout.slots.length) {
    const first = layout.slots[last.slots[0]]
    const step = perRow > 1 ? layout.slots[1].x - layout.slots[0].x : 0
    for (let c = last.slots.length; c < perRow; c++) {
      out.push({ key: `ghost-${c}`, part: 'ghost', z: first.z, rect: { x: first.x + step * c, y: first.y, w: first.w, h: first.h } })
    }
  }
  return out
}

/**
 * The parts a material draws for a number of cards, merged across both breakpoints. With `count`
 * 0 the scene draws an empty row of debossed ghost slots (the empty wallet).
 */
export function sceneParts(material: WalletMaterialId, count: number): ScenePart[] {
  const m = walletMaterials[material]
  const empty = count === 0
  const merged = new Map<string, ScenePart>()
  for (const bp of ['wide', 'narrow'] as const) {
    for (const p of partsFor(m, walletLayout(empty ? (bp === 'wide' ? 4 : 2) : count, bp), empty)) {
      const { rect, z, ...rest } = p
      const prev: ScenePart = merged.get(rest.key) ?? { ...rest, z: { wide: z, narrow: z }, wide: null, narrow: null }
      prev[bp] = rect
      prev.z[bp] = z
      merged.set(rest.key, prev)
    }
  }
  return [...merged.values()]
}
