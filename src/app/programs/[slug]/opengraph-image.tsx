// Open Graph image (src/lib/seo): computed from the data at build time.
import { notFound } from 'next/navigation'
import { data } from '@/lib/guide/client-data'
import { OG_CONTENT_TYPE, OG_SIZE, renderOg } from '@/lib/seo/og'
import { programmeOg } from '@/lib/seo/og-content'

export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export function generateStaticParams() {
  return data.programmes.map((p) => ({ slug: p.slug }))
}

export const alt = 'A programme on PointsMax and the Indian cards that transfer to it'

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const input = programmeOg(data, slug)
  if (!input) notFound()
  return renderOg(input)
}
