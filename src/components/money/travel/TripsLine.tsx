import Link from 'next/link'
import type { Trip } from '@/lib/money/trips'
import { Amount } from '../amount'
import { CategoryIcon } from '../look'
import { useRegion, useWords } from '../region'

/** On the spending page: the last few trips, and the way to all of them. */
export function TripsLine({ trips, example }: { trips: Trip[]; example: boolean }) {
  const write = useWords()
  const { base } = useRegion()
  if (!trips.length) return null
  return (
    <section className="mo-section" aria-labelledby="mo-trips-h">
      <h2 id="mo-trips-h" className="pm-h2">Where you went</h2>
      <div className="pm-panel">
        <ul className="mo-rows">
          {trips.slice(0, 3).map((t) => (
            <li key={t.id}>
              <CategoryIcon id="travel" />
              <span className="mo-row__name">{t.name}<span className="mo-row__meta">{write.span(t.from, t.to)}</span></span>
              {t.read ? <Amount paise={t.spent} /> : null}
            </li>
          ))}
        </ul>
        <p className="mo-acc__note"><Link className="pm-link" href={`${base}/travel${example ? '?example=1' : ''}`}>See your map and what each trip cost</Link></p>
      </div>
    </section>
  )
}
