'use client'

import { useState } from 'react'
import { formatDate, formatNumber, transfer, unitWord } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { ChangeTable } from '@/components/changes/ChangeTable'
import { cardChange } from '@/components/changes/model'
import { PointsField } from '@/components/wallet/PointsField'
import { LiveRegion } from '@/components/ui/live-region'

/** A change guide's live table: one balance, the rates and what it becomes today and from the date (the same table as /changes). */
export function ChangeGuide({ card, effective }: { card: string; effective: string }) {
  const change = cardChange(data, card, effective)
  const c = data.card(card)
  const [points, setPoints] = useState<number | null>(null)
  if (!change || !c) return null
  const band = change.bands.find((b) => b.after)
  let live = ''
  if (points && band) {
    const p = data.programme(band.programmes[0])
    const before = transfer(data, card, band.programmes[0], points, 'today').miles
    const after = transfer(data, card, band.programmes[0], points, effective).miles
    live = `${formatNumber(before)} ${unitWord(p?.kind ?? 'airline', before)} in ${p?.shortName} today, ${formatNumber(after)} from ${formatDate(effective)}.`
  }
  return (
    <section aria-labelledby="gd-change-h" className="gd-live">
      <h2 id="gd-change-h" className="pm-h2">Today and from {formatDate(effective)}</h2>
      <div className="gd-tools">
        <div>
          <label htmlFor="gd-points" className="pm-fieldlabel">Your {c.pointsName}</label>
          <PointsField id="gd-points" value={points} onChange={setPoints} placeholder="Type a balance" />
        </div>
      </div>
      <LiveRegion text={live} />
      <ChangeTable index={data} change={change} points={points} id="gd-change" />
    </section>
  )
}
