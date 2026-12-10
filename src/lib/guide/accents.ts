// The accent palettes: one hue per bank (for card items) and per alliance or
// hotels (for programme items). Muted mid-tones tuned to sit beside paper,
// night and terracotta; the CSS derives every tint (band, border, text,
// hover) from them against the surface (.pm-accent in src/styles/tokens.css),
// and text tints reach AA contrast on both surfaces. Values are "R G B".

import type { CSSProperties } from 'react'
import { allianceOf } from './calc/wallet'
import type { ClientProgramme } from './calc/types'

export const BANK_ACCENTS: Record<string, string> = {
  hdfc: '46 84 150',
  axis: '151 39 77',
  'amex-india': '47 111 143',
  'sbi-card': '30 120 120',
  kotak: '190 40 50',
  icici: '176 90 30',
}

export type AccentGroup = 'Star Alliance' | 'oneworld' | 'SkyTeam' | 'Unaligned' | 'Hotels'

export const ALLIANCE_ACCENTS: Record<AccentGroup, string> = {
  'Star Alliance': '70 80 120',
  oneworld: '128 50 90',
  SkyTeam: '40 100 150',
  Unaligned: '140 110 50',
  Hotels: '90 120 80',
}

/** Terracotta: the brand accent, for anything that is not a bank or a programme. */
export const BRAND_ACCENT = '161 63 29'

export function bankAccent(bank: string): string {
  return BANK_ACCENTS[bank] ?? BRAND_ACCENT
}

/** A programme's accent group: its alliance, unaligned airlines, or hotels. */
export function accentGroup(p: Pick<ClientProgramme, 'kind' | 'alliance'>): AccentGroup {
  return p.kind === 'hotel' ? 'Hotels' : (allianceOf(p as ClientProgramme) ?? 'Unaligned')
}

export function programmeAccent(p: Pick<ClientProgramme, 'kind' | 'alliance'>): string {
  return ALLIANCE_ACCENTS[accentGroup(p)]
}

/** Style for a component that takes an accent: <div className="pm-accent" style={accentStyle(bankAccent('axis'))}>. */
export function accentStyle(rgb: string): CSSProperties {
  return { '--accent': rgb } as CSSProperties
}
