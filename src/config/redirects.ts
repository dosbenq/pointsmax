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
 * Pages removed in v3, when the wallet became the home page. Next keeps the
 * query string on a redirect, so an old share link /wallet?w=... opens the
 * same wallet at /?w=....
 */
const V3_REMOVED: Redirect[] = [
  { source: '/wallet', destination: '/', permanent: true },
  { source: '/compare', destination: '/cards', permanent: true },
  { source: '/banks', destination: '/cards', permanent: true },
  { source: '/banks/:slug', destination: '/cards?bank=:slug', permanent: true },
  { source: '/changes', destination: '/cards', permanent: true },
  { source: '/guides', destination: '/', permanent: true },
  { source: '/guides/:slug', destination: '/', permanent: true },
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
  // Everything else under /in and /us (including /in itself) goes home.
  { source: `/${REGION}/:path*`, destination: '/', permanent: true },
  ...REMOVED_PAGES.map((page) => ({ source: `/${page}/:path*`, destination: '/', permanent: true as const })),
  // Guides retired in v2: each goes to the page that now answers its question.
  ...RETIRED_GUIDES.map(([slug, destination]) => ({ source: `/guides/${slug}`, destination, permanent: true as const })),
  ...V3_REMOVED,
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
