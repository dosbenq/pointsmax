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

export const LEGACY_REDIRECTS: Redirect[] = [
  // Region-prefixed pages with a direct successor. Order matters: first match wins.
  ...['privacy', 'terms', 'cards', 'programs'].map((page) => ({
    source: `/${REGION}/${page}`,
    destination: `/${page}`,
    permanent: true as const,
  })),
  { source: '/how-it-works', destination: '/#how-we-check', permanent: true },
  { source: `/${REGION}/how-it-works`, destination: '/#how-we-check', permanent: true },
  // Everything else under /in and /us (including /in itself) goes home.
  { source: `/${REGION}/:path*`, destination: '/', permanent: true },
  ...REMOVED_PAGES.map((page) => ({ source: `/${page}/:path*`, destination: '/', permanent: true as const })),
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
