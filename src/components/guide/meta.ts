import type { Metadata } from 'next'

/** Page metadata for guide pages. Pages built on sample data stay out of search results. */
export function guideMetadata({ title, description, path, sample }: { title: string; description: string; path: string; sample: boolean }): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: 'PointsMax' },
    robots: sample ? { index: false, follow: true } : undefined,
  }
}
