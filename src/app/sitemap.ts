import type { MetadataRoute } from 'next'
import { siteOrigin } from '@/config/site'
import { GUIDE_SOURCES } from '@/components/guides/content'
import { data } from '@/lib/guide/client-data'
import { buildSitemap } from '@/lib/sitemap'

export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemap(data, GUIDE_SOURCES, siteOrigin())
}
