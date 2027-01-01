'use client'

import Link from 'next/link'
import { REGIONS, type RegionId } from '@/lib/money/region'
import { useRegion } from './region'

const ALL = Object.keys(REGIONS) as RegionId[]

/** The same page for the other country. */
export function Countries({ path }: { /** After the region's own base: "/cards", or nothing for the overview. */ path: string }) {
  const here = useRegion().id
  return (
    <nav className="mo-countries" aria-label="Country">
      {ALL.map((id) => <Link key={id} href={`${REGIONS[id].base}${path}`} aria-current={id === here ? 'true' : undefined}>{REGIONS[id].country}</Link>)}
    </nav>
  )
}
