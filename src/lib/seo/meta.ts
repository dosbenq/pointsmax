import type { Metadata } from 'next'

/** A page's metadata: its own title, description and canonical path (query-string states canonicalise to the bare path). */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: 'PointsMax' },
  }
}
