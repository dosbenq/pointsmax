// Open Graph image (src/lib/seo): computed from the data at build time.
import { notFound } from 'next/navigation'
import { data } from '@/lib/guide/client-data'
import { OG_CONTENT_TYPE, OG_SIZE, renderOg } from '@/lib/seo/og'
import { cardOg } from '@/lib/seo/og-content'

export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export function generateStaticParams() {
  return data.cards.map((c) => ({ slug: c.slug }))
}

export const alt = 'A card on PointsMax and the programmes its points reach'

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const input = cardOg(data, slug)
  if (!input) notFound()
  return renderOg(input)
}
