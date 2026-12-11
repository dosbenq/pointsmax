import { milesPer100, pointsPer100, scoreText } from '@/lib/guide/calc'
import { baseRate } from '@/lib/guide/calc/review'
import { data } from '@/lib/guide/client-data'
import { cardFacts, ratingOf } from '@/lib/guide/card-facts-data'
import { StatusMark } from '@/components/ui/StatusMark'
import { NOT_STATED, feeText, per100Text } from './review-words'
import './card-review.css'

/**
 * One card's facts in a line, for lists that compare cards (the compare page):
 * rating, annual fee, earning per Rs 100, miles per Rs 100 and the best
 * programme. A server component: drop it into any server-rendered list with
 * <CardFactsSummary card={slug} />. Figures come from the engine; a missing
 * fact reads "Not stated by the bank" or "Not rated".
 */
export function CardFactsSummary({ card, className }: { card: string; className?: string }) {
  const facts = cardFacts(card)
  const rating = ratingOf(card)
  const per100 = pointsPer100(baseRate(facts))
  const best = milesPer100(data, facts, card)
  const top = best.airline ?? best.hotel
  const fees = facts?.fees
  return (
    <dl className={['cfs', className].filter(Boolean).join(' ')}>
      <div><dt>Rating</dt><dd>{rating?.status === 'rated' ? `${scoreText(rating.score)} / 5` : 'Not rated'}</dd></div>
      <div><dt>Annual fee</dt><dd>{fees && fees.tier !== 'unconfirmed' ? feeText(fees.annual) : NOT_STATED}{fees?.tier === 'reported' ? <> <StatusMark tier="reported" /></> : null}</dd></div>
      <div><dt>Earns</dt><dd>{per100 !== null ? per100Text(per100) : NOT_STATED}</dd></div>
      <div><dt>{top?.programme.kind === 'hotel' ? 'Hotel points' : 'Miles'}</dt><dd>{top ? per100Text(top.perHundred) : 'None'}{top && top.tier !== 'confirmed' ? <> <StatusMark tier={top.tier} /></> : null}</dd></div>
      <div><dt>Best</dt><dd>{top ? top.programme.name : 'None'}</dd></div>
    </dl>
  )
}

export type FactRow = { term: string; detail: string }

/** The same summary as plain rows, for a client list that cannot render a server component (the compare page). */
export function cardFactRows(card: string): FactRow[] {
  const facts = cardFacts(card)
  const rating = ratingOf(card)
  const per100 = pointsPer100(baseRate(facts))
  const best = milesPer100(data, facts, card)
  const top = best.airline ?? best.hotel
  const fees = facts?.fees
  const reported = (tier: string | undefined) => (tier === 'reported' ? ' (reported)' : '')
  return [
    { term: 'Rating', detail: rating?.status === 'rated' ? `${scoreText(rating.score)} / 5` : 'Not rated' },
    { term: 'Annual fee', detail: fees && fees.tier !== 'unconfirmed' ? `${feeText(fees.annual)}${reported(fees.tier)}` : NOT_STATED },
    { term: 'Earns', detail: per100 !== null ? per100Text(per100) : NOT_STATED },
    { term: top?.programme.kind === 'hotel' ? 'Hotel points' : 'Miles', detail: top ? `${per100Text(top.perHundred)} in ${top.programme.name}${reported(top.tier)}` : 'None' },
  ]
}
