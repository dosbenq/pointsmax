// Server code only: reads the checked card facts and keeps the few figures the
// plan page needs for each card, so the browser never loads the whole file.

import { cardFacts } from '@/lib/guide/card-facts-data'
import { data } from '@/lib/guide/client-data'
import type { PointValue } from '@/lib/guide/calc/facts'
import { faceData } from '@/components/ui/CardPic'
import { cardLimits } from './card-limits'
import type { CardBack } from './cards'

const GST = 1.18

/** Every card whose bank states both what it earns and what a point is worth, by name. */
export function cardBacks(): CardBack[] {
  return data.cards.flatMap((card): CardBack[] => {
    const facts = cardFacts(card.slug)
    const base = facts?.earn && facts.earn.tier !== 'unconfirmed' ? facts.earn.base : null
    if (!facts || !base || base.upTo) return []
    // A value for turning points into miles is a value for a mile.
    const values = (facts.earn!.values ?? []).filter((v) => v.rupeesPerPoint > 0 && !/^air miles/i.test(v.use))
    // "5 points per Rs 150", or "2% back" from a bank that pays it in points worth more or less than a rupee.
    const earns = base.points !== null && base.perRupees !== null ? (base.points / base.perRupees) * 100 : base.percentBack
    const per100 = (v: PointValue) => earns! * v.rupeesPerPoint
    const cash = base.percentBack !== null ? { per100: base.percentBack, perPoint: null, use: 'Cashback' } : null
    const points = earns !== null ? [...values].sort((a, b) => b.rupeesPerPoint - a.rupeesPerPoint) : []
    const best = points.length ? { per100: per100(points[0]), perPoint: points[0].rupeesPerPoint, use: points[0].use } : cash
    if (!best) return []
    const last = points.at(-1)
    const plain = last && last.rupeesPerPoint < points[0].rupeesPerPoint ? { per100: per100(last), perPoint: last.rupeesPerPoint, use: last.use } : null
    const fee = facts.fees?.annual?.amount ?? null
    return [{
      slug: card.slug,
      name: card.shortName,
      face: faceData(card),
      best,
      plain,
      fee: fee === null ? null : Math.round(fee * (facts.fees!.annual!.plusGst ? GST : 1) * 100),
      waivedAt: facts.fees?.waiver?.spend ? facts.fees.waiver.spend * 100 : null,
      limits: cardLimits(card.slug, facts.earn!.excluded),
      excluded: facts.earn!.excluded,
    }]
  }).sort((a, b) => a.name.localeCompare(b.name))
}
