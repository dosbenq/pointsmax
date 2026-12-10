import type { MetadataRoute } from 'next'
import { siteOrigin } from '@/config/site'

export default function robots(): MetadataRoute.Robots {
  return {
    // /kit is reachable but carries noindex; crawlers must be allowed to read that.
    rules: [{ userAgent: '*', allow: '/', disallow: '/api/' }],
    sitemap: `${siteOrigin()}/sitemap.xml`,
  }
}
