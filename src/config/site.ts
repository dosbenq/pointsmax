/** Site-wide settings: name, description, contact and the public origin. */

export const SITE_NAME = 'PointsMax'

export const SITE_TITLE = 'PointsMax: what Indian credit card points can book'

export const SITE_DESCRIPTION =
  'An independent guide to transferring Indian credit card points to airlines and hotels. Every transfer checked on the bank’s own page, quoted and dated.'

/** Address for privacy and other requests, shown on the privacy and terms pages. */
export const CONTACT_EMAIL = 'hello@pointsmax.com'

function toOrigin(raw: string | undefined): string | null {
  const value = raw?.trim()
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : null
  } catch {
    return null
  }
}

/**
 * The public origin used for canonical URLs, the sitemap and Open Graph.
 * NEXT_PUBLIC_APP_URL wins; on Vercel the production domain is the fallback;
 * locally it is http://localhost:<PORT>.
 */
export function siteOrigin(): string {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  return (
    toOrigin(process.env.NEXT_PUBLIC_APP_URL) ??
    toOrigin(vercel ? `https://${vercel}` : undefined) ??
    `http://localhost:${process.env.PORT?.trim() || '3000'}`
  )
}
