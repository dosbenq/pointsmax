/**
 * Permanent redirects from the old app's URLs to the closest page of the guide.
 * The old app lived under /in and /us (search, profile, privacy, terms, ...)
 * plus a few top-level pages. Keep these until search engines have dropped the
 * old URLs; they cost nothing.
 */
export interface Redirect {
  source: string
  destination: string
  permanent: true
}

/** A redirect that only applies when the query holds a key (share links). Temporary: / is a page of its own. */
export interface SharedRedirect {
  source: string
  has: { type: 'query'; key: string }[]
  destination: string
  permanent: false
}

const REGION = ':region(in|us)'

/** Old top-level pages that no longer exist. */
const REMOVED_PAGES = [
  'award-search',
  'calculator',
  'card-recommender',
  'earning-calculator',
  'hotel-search',
  'onboarding',
  'pricing',
  'profile',
  'auth',
]

/** Guides retired in v2, and the page that now answers each one's question. */
const RETIRED_GUIDES: [slug: string, destination: string][] = [
  ['hdfc-infinia-transfer-partners', '/cards/hdfc-infinia'],
  ['amex-india-membership-rewards-partners', '/cards/amex-india-platinum-charge'],
  ['sbi-card-miles-and-kotak-air-cards', '/programs/air-india-maharaja-club'],
]

/**
 * v5: the wallet moved back to /wallet and the home page explains the site.
 * Share links made in v3 and v4 point at /?w=... (and the older home page's
 * /?card=...&points=...): they forward to /wallet. Next keeps the query
 * string on a redirect, so nothing in the link is lost. (The home page's
 * prepaint script forwards them too, for hosts that skip these rules.)
 */
export const SHARE_REDIRECTS: SharedRedirect[] = [
  { source: '/', has: [{ type: 'query', key: 'w' }], destination: '/wallet', permanent: false },
  { source: '/', has: [{ type: 'query', key: 'card' }], destination: '/wallet', permanent: false },
]

/** Guides, removed in v5: each goes to the page that now answers its question; Changes became News. */
const V5_GUIDES: [slug: string, destination: string][] = [
  ['axis-atlas-rate-change', '/news'],
  ['axis-magnus-for-burgundy-changes', '/news'],
  ['cards-that-transfer-to-air-india-maharaja-club', '/programs/air-india-maharaja-club'],
  ['cards-that-transfer-to-krisflyer', '/programs/singapore-krisflyer'],
  ['avios-british-airways-qatar-finnair', '/programs/british-airways-club'],
  ['hotel-transfers-marriott-accor-hilton-ihg', '/programs'],
  ['how-much-can-i-transfer', '/banks'],
  ['which-axis-card', '/banks/axis'],
  ['before-you-transfer', '/how-we-check'],
]
const V5_REMOVED: Redirect[] = [
  { source: '/changes', destination: '/news', permanent: true },
  ...V5_GUIDES.map(([slug, destination]) => ({ source: `/guides/${slug}`, destination, permanent: true as const })),
  { source: '/guides/:path*', destination: '/news', permanent: true },
]

export const LEGACY_REDIRECTS: Redirect[] = [
  // Region-prefixed pages with a direct successor. Order matters: first match wins.
  ...['privacy', 'terms', 'cards', 'programs'].map((page) => ({
    source: `/${REGION}/${page}`,
    destination: `/${page}`,
    permanent: true as const,
  })),
  { source: '/how-it-works', destination: '/how-we-check', permanent: true },
  { source: `/${REGION}/how-it-works`, destination: '/how-we-check', permanent: true },
  // Everything else under /in and /us (including both themselves) goes home, except the American money pages.
  { source: '/in/:path*', destination: '/', permanent: true },
  { source: '/us', destination: '/', permanent: true },
  { source: '/us/:path((?!money$|money/).*)', destination: '/', permanent: true },
  ...REMOVED_PAGES.map((page) => ({ source: `/${page}/:path*`, destination: '/', permanent: true as const })),
  // Guides retired in v2: each goes to the page that now answers its question.
  ...RETIRED_GUIDES.map(([slug, destination]) => ({ source: `/guides/${slug}`, destination, permanent: true as const })),
  ...V5_REMOVED,
]

/**
 * /path/ -> /path. next.config.ts turns off Next's own trailing-slash redirect
 * because PostHog's API paths under /ingest end in a slash; this restores it
 * for every other path.
 */
export const TRAILING_SLASH_REDIRECT: Redirect = {
  source: '/:path((?!ingest/).+)/',
  destination: '/:path',
  permanent: true,
}
