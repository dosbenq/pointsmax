// The whole site map, for the header and the footer.

export const MAIN_NAV = [
  { href: '/cards', label: 'Cards' },
  { href: '/programs', label: 'Programmes' },
] as const

export const FOOTER_NAV = [
  { href: '/how-we-check', label: 'How we check' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
] as const

/** The section a path belongs to, for aria-current: "/cards/axis-atlas" -> "/cards". */
export function sectionOf(path: string | undefined): string | undefined {
  if (!path) return undefined
  return MAIN_NAV.find((n) => path === n.href || path.startsWith(`${n.href}/`))?.href
}
