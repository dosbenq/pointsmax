// The v2 information architecture. One list for the header, the phone menu and the footer.

export const MAIN_NAV = [
  { href: '/', label: 'Home' },
  { href: '/cards', label: 'Cards' },
  { href: '/programs', label: 'Programmes' },
  { href: '/compare', label: 'Compare' },
  { href: '/changes', label: 'Changes' },
  { href: '/guides', label: 'Guides' },
  { href: '/wallet', label: 'Wallet' },
] as const

export const ABOUT_NAV = [
  { href: '/how-we-check', label: 'How we check' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
] as const

export type NavHref = (typeof MAIN_NAV)[number]['href']

/** The section a path belongs to, for aria-current: "/cards/axis-atlas" -> "/cards". */
export function sectionOf(path: string | undefined): string | undefined {
  if (!path) return undefined
  if (path === '/') return '/'
  return MAIN_NAV.find((n) => n.href !== '/' && (path === n.href || path.startsWith(`${n.href}/`)))?.href ?? path
}
