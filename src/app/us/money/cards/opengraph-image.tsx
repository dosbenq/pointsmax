// Open Graph image (src/lib/seo).
import { OG_CONTENT_TYPE, OG_SIZE, renderOg } from '@/lib/seo/og'
import { INDEX_OG } from '@/lib/seo/og-content'

export const alt = 'What your cards pay you, on PointsMax'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default function Image() {
  return renderOg(INDEX_OG.usMoney())
}
