// Open Graph image (src/lib/seo): computed from the data at build time.
import { notFound } from 'next/navigation'
import { data } from '@/lib/guide/client-data'
import { OG_CONTENT_TYPE, OG_SIZE, renderOg } from '@/lib/seo/og'
import { bankOg } from '@/lib/seo/og-content'

export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export function generateStaticParams() {
  return data.banks.map((b) => ({ slug: b.slug }))
}

export const alt = 'An Indian bank on PointsMax and where its card points go'

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const input = bankOg(data, slug)
  if (!input) notFound()
  return renderOg(input)
}
