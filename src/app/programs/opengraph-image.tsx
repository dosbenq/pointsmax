// Open Graph image (src/lib/seo): computed from the data at build time.
import { OG_CONTENT_TYPE, OG_SIZE, renderOg } from '@/lib/seo/og'
import { INDEX_OG } from '@/lib/seo/og-content'
import { data } from '@/lib/guide/client-data'

export const alt = 'Every airline and hotel programme Indian cards reach'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default function Image() {
  return renderOg(INDEX_OG.programmes(data))
}
