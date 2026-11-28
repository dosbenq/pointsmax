import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getLabPrograms } from '../_kit/programs'
import { PassApp } from './PassApp'

export const metadata: Metadata = {
  title: 'Design C · Boarding passes',
  robots: { index: false, follow: false },
}

// Direction C: one question at a time; every airline you can reach is a boarding pass.
export default function BoardingPassesPreview() {
  return (
    <Suspense>
      <PassApp programs={{ us: getLabPrograms('us'), in: getLabPrograms('in') }} />
    </Suspense>
  )
}
