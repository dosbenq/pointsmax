import type { Metadata } from 'next'
import { Suspense } from 'react'
import { LabToolbar } from './_kit/LabToolbar'

// Design previews: unlinked and never indexed. Not part of the product.
export const metadata: Metadata = {
  title: 'Design preview',
  robots: { index: false, follow: false },
}

export default function LabLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Suspense>
        <LabToolbar />
      </Suspense>
    </>
  )
}
