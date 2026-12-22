// The whole site map, for the header and the footer.

export const MAIN_NAV = [
  { href: '/wallet', label: 'Wallet' },
  { href: '/money', label: 'Money' },
  { href: '/map', label: 'Map' },
  { href: '/cards', label: 'Cards' },
  { href: '/programs', label: 'Programmes' },
  { href: '/compare', label: 'Compare' },
  { href: '/news', label: 'News' },
] as const

/** Banks are reached from the cards pages and here. */
export const FOOTER_NAV = [
  { href: '/banks', label: 'Banks' },
  { href: '/how-we-check', label: 'How we check' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
] as const

/** Sections that belong to a header item without being one: a bank page sits under Cards. */
const SECTION_OF: Record<string, string> = { '/banks': '/cards' }

/** The section a path belongs to, for aria-current: "/cards/axis-atlas" -> "/cards", "/banks/axis" -> "/cards". */
export function sectionOf(path: string | undefined): string | undefined {
  if (!path) return undefined
  const hit = MAIN_NAV.find((n) => path === n.href || path.startsWith(`${n.href}/`))?.href
  if (hit) return hit
  const parent = Object.keys(SECTION_OF).find((p) => path === p || path.startsWith(`${p}/`))
  return parent ? SECTION_OF[parent] : undefined
}
