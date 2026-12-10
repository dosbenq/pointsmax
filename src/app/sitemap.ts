import type { MetadataRoute } from 'next'
import { siteOrigin } from '@/config/site'
import { getGuideModel } from '@/lib/guide/load'
import { buildSitemap } from '@/lib/sitemap'

export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemap(getGuideModel(), siteOrigin())
}
