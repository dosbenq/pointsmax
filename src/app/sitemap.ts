import type { MetadataRoute } from 'next'
import { siteOrigin } from '@/config/site'
import { data } from '@/lib/guide/client-data'
import { buildSitemap } from '@/lib/sitemap'

export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemap(data, siteOrigin())
}
