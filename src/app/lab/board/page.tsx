import type { Metadata } from 'next'
import { Suspense } from 'react'
import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import './board.css'
import { getLabPrograms } from '../_kit/programs'
import { BoardScreen } from './BoardScreen'

export const metadata: Metadata = {
  title: 'A · Departure board · Design preview',
  robots: { index: false, follow: false },
}

// Direction A: the search is a sentence you fill in; results land on a split-flap departures board.
export default function DepartureBoardPreview() {
  const programs = { us: getLabPrograms('us'), in: getLabPrograms('in') }
  return (
    <Suspense>
      <BoardScreen programs={programs} />
    </Suspense>
  )
}
