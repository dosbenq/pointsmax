import Link from 'next/link'
import { RATING, RATING_PART_KEYS, REACH_COUNT_FULL, REACH_WEIGHT, rateAll, rateCard, scoreText, type Scale } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { oneDecimal } from '@/lib/guide/calc/review'
import { data } from '@/lib/guide/client-data'
import { cardFacts, cardFactsFile } from '@/lib/guide/card-facts-data'
import { rupees } from './review-words'

/** The card used for the worked example: earning, routes and fees all confirmed by the bank. */
export const WORKED_EXAMPLE = 'sbi-card-miles-elite'

function scaleText(key: (typeof RATING_PART_KEYS)[number], scale: Scale): string {
  const pts = scale.map(([x, y]) => {
    const v = key === 'cost' ? (x === 0 ? 'no fee' : rupees(x)) : key === 'room' ? formatNumber(x) : oneDecimal(x)
    return `${v} = ${oneDecimal(y)}`
  })
  return pts.join(', ')
}

/**
 * "How we rate" on /how-we-check: the parts, weights and scales, read from the
 * engine's own RATING table, and a worked example computed at build time, so
 * the page can never drift from the code.
 */
export function CardReviewMethod() {
  const example = rateCard(data, cardFacts(WORKED_EXAMPLE), WORKED_EXAMPLE)
  const name = data.card(WORKED_EXAMPLE)?.name ?? WORKED_EXAMPLE
  const all = rateAll(data, cardFactsFile)
  const rated = all.filter((r) => r.status === 'rated').length
  return (
    <section className="pm-prose__section" id="how-we-rate" aria-labelledby="how-we-rate-h">
      <h2 id="how-we-rate-h" className="pm-h2">How we rate a card</h2>
      <p>
        The PointsMax rating answers one question: how well does this card turn spend into airline miles and hotel points? It is not a verdict on the card as a whole:
        cashback, insurance, lounges and service are not in it. It is a score out of 5, to one decimal, from four parts with fixed weights. Today {formatNumber(rated)} of {formatNumber(all.length)} cards are rated.
      </p>
      <ul>
        {RATING_PART_KEYS.map((k) => {
          const p = RATING.parts[k]
          return (
            <li key={k}>
              <strong>{p.label}, {Math.round(p.weight * 100)}%.</strong> {p.explain} Scale: {scaleText(k, p.scale)}, in a straight line between.
            </li>
          )
        })}
      </ul>
      <p>
        A rate the bank does not publish itself (one card holders report) counts at {Math.round(RATING.reportedFactor * 100)}% in earning and in how much can move, and {oneDecimal(REACH_WEIGHT.reported)} of a published one in where the points can go
        (programmes count up to {formatNumber(REACH_COUNT_FULL)}). Where a bank has announced a change to its transfer rates, we rate on the rates after the change.
        Earning counts ordinary spend at the base rate; higher rates in some categories are not in the score.
      </p>
      <p>
        <strong>Not rated</strong> means we do not have enough confirmed facts: the bank’s earning figures disagree or are given only as a percentage back, the points move to no programme we can confirm, or the annual fee is not stated. We never guess a score.
      </p>
      {example.status === 'rated' ? (
        <>
          <p><strong>Worked example: {name}.</strong></p>
          <ul>
            {example.parts.map((p) => (
              <li key={p.key}>{p.label}: {p.detail}, so {p.score.toFixed(2)} out of 5, weighted {Math.round(p.weight * 100)}%.</li>
            ))}
          </ul>
          <p>
            {example.parts.map((p) => `${Math.round(p.weight * 100)}% × ${p.score.toFixed(2)}`).join(' + ')} = {example.parts.reduce((n, p) => n + p.weight * p.score, 0).toFixed(2)}, shown as <strong>{scoreText(example.score)} out of 5</strong>.{' '}
            <Link href={`/cards/${WORKED_EXAMPLE}`} className="pm-link">See the card</Link>.
          </p>
        </>
      ) : null}
    </section>
  )
}
