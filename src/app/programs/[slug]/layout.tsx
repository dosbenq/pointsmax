import type { ReactNode } from 'react'
import { siteOrigin } from '@/config/site'
import { data } from '@/lib/guide/client-data'
import { breadcrumbList, crumbs, JsonLd } from '@/lib/seo/structured-data'

// Structured data only (src/lib/seo): the page's breadcrumb trail. Renders the page unchanged.
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const trail = crumbs.programme(data, slug)
  return (
    <>
      {trail ? <JsonLd data={breadcrumbList(siteOrigin(), trail)} /> : null}
      {children}
    </>
  )
}
