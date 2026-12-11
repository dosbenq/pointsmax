// Open Graph image (src/lib/seo): computed from the data at build time.
import { notFound } from 'next/navigation'
import { GUIDE_SOURCES, guideBySlug } from '@/components/guides/content'
import { data } from '@/lib/guide/client-data'
import { OG_CONTENT_TYPE, OG_SIZE, renderOg } from '@/lib/seo/og'
import { guideOg } from '@/lib/seo/og-content'

export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export function generateStaticParams() {
  return GUIDE_SOURCES.map((g) => ({ slug: g.slug }))
}

export const alt = 'A PointsMax guide, with every figure from the bank data'

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const guide = guideBySlug(data, slug)
  if (!guide) notFound()
  return renderOg(guideOg(guide))
}
