import Link from 'next/link'
import { bankValues, goodFor, milesPer100, pointsPer100, scoreText, watchOut, type CardFacts, type Rating, type Tier } from '@/lib/guide/calc'
import { formatDate } from '@/lib/guide/calc/format'
import { oneDecimal } from '@/lib/guide/calc/review'
import { data } from '@/lib/guide/client-data'
import { cardFacts, ratingOf } from '@/lib/guide/card-facts-data'
import { StatusMark } from '@/components/ui/StatusMark'
import { CardReviewSpend } from './CardReviewSpend'
import { NOT_STATED, NO_CRITERIA, ageText, feeText, incomeLines, per100Text, rateText, rupees } from './review-words'
import './card-review.css'

function Mark({ tier }: { tier: Tier | null | undefined }) {
  return tier && tier !== 'confirmed' ? <> <StatusMark tier={tier} /></> : null
}

/** The rating, with its four parts on demand. */
export function RatingBlock({ rating }: { rating: Rating | undefined }) {
  if (!rating) return null
  if (rating.status === 'not-rated') {
    return (
      <div className="cr-rating" data-rated="false">
        <p className="cr-rating__score"><span className="cr-rating__nr">Not rated</span></p>
        <p className="cr-note">{rating.reason}</p>
      </div>
    )
  }
  return (
    <div className="cr-rating">
      <p className="cr-rating__score">
        <span className="cr-rating__num pm-num">{scoreText(rating.score)}</span>
        <span className="cr-rating__of">out of 5</span>
      </p>
      <p className="cr-note">
        PointsMax rating for turning spend into miles and hotel points, not for the card as a whole.{' '}
        <Link href="/how-we-check#how-we-rate" className="pm-link">How we rate</Link>
      </p>
      <details className="cr-parts">
        <summary>The four parts</summary>
        <table className="cr-parts__table">
          <tbody>
            {rating.parts.map((p) => (
              <tr key={p.key}>
                <th scope="row">{p.label} <span className="cr-note">({Math.round(p.weight * 100)}%)</span></th>
                <td className="pm-num">{oneDecimal(p.score)}</td>
                <td className="cr-note">{p.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rating.when !== 'today' ? <p className="cr-note">Rated on the transfer rates from {formatDate(rating.when)}, after the change the bank has announced.</p> : null}
      </details>
    </div>
  )
}

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="cr-dl__row">
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/**
 * The review above a card's "Where {points} go" table: a summary line (rating,
 * fee, earning per Rs 100, "Good for", one "Watch out for"), then what it earns
 * (with the yearly picture), fees, who can get it and perks. Every figure is
 * from the engine; a fact we do not have is said plainly, never guessed.
 */
export function CardReview({ card }: { card: string }) {
  const c = data.card(card)
  if (!c) return null
  const facts: CardFacts | null = cardFacts(card)
  const rating = ratingOf(card)
  const earn = facts?.earn ?? null
  const base = earn && earn.tier !== 'unconfirmed' ? earn.base : null
  const per100 = pointsPer100(base)
  const miles = milesPer100(data, facts, card)
  const best = miles.airline ?? miles.hotel
  const good = goodFor(data, facts, card)
  const watch = watchOut(data, facts, card)
  const values = bankValues(facts)
  const fees = facts?.fees ?? null
  const feesKnown = fees && fees.tier !== 'unconfirmed'
  const el = facts?.eligibility ?? null
  const elKnown = el && el.tier !== 'unconfirmed' && (el.inviteOnly !== null || el.age || el.income || el.note)
  const perks = facts?.perks ?? null
  const perksKnown = perks && perks.tier !== 'unconfirmed'
  const id = (s: string) => `cr-${s}`

  return (
    <section className="cr" aria-labelledby={id('title')}>
      <h2 id={id('title')} className="pm-h2">Our review</h2>

      <div className="cr-summary">
        <RatingBlock rating={rating} />
        <dl className="cr-key">
          <div>
            <dt>Annual fee</dt>
            <dd>{feesKnown ? <>{feeText(fees.annual)}{fees.waiver?.spend != null && fees.annual?.amount ? <span className="cr-note"> waived at {rupees(fees.waiver.spend)}</span> : null}<Mark tier={fees.tier} /></> : NOT_STATED}</dd>
          </div>
          <div>
            <dt>Earns</dt>
            <dd>{per100 !== null ? <>{per100Text(per100)}<span className="cr-note"> {c.pointsName}</span><Mark tier={earn?.tier} /></> : earn?.tier === 'unconfirmed' ? 'Not confirmed' : NOT_STATED}</dd>
          </div>
          <div>
            <dt>{best?.programme.kind === 'hotel' ? 'Hotel points' : 'Miles'}</dt>
            <dd>{best ? <>{per100Text(best.perHundred)}<span className="cr-note"> in {best.programme.name}</span><Mark tier={best.tier} /></> : 'None we can work out'}</dd>
          </div>
        </dl>
        {good.length ? (
          <div className="cr-good">
            <h3 className="cr-label">Good for</h3>
            <ul>
              {good.map((g) => <li key={g.text}>{g.text}<Mark tier={g.tier} /></li>)}
            </ul>
          </div>
        ) : null}
        {watch ? (
          <p className="cr-watch"><span className="cr-label">Watch out for</span> {watch.text}<Mark tier={watch.tier} /></p>
        ) : null}
      </div>

      <div className="cr-sections">
        <section className="cr-section" aria-labelledby={id('earns')}>
          <h3 id={id('earns')} className="cr-h3">What it earns<Mark tier={earn?.tier === 'reported' ? 'reported' : null} /></h3>
          {!earn ? (
            <p>{NOT_STATED}.</p>
          ) : earn.tier === 'unconfirmed' ? (
            <p>We could not confirm how many {c.pointsName} it earns: the bank’s own figures disagree, so we show none.</p>
          ) : (
            <>
              <table className="pm-table cr-table">
                <caption className="pm-sr">Earning rates</caption>
                <thead>
                  <tr>
                    <th scope="col">Spend</th>
                    <th scope="col">Bank’s rate</th>
                    <th scope="col" className="pm-table__num">Per Rs 100</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td data-head="">Ordinary spend</td>
                    <td data-label="Bank’s rate">{base ? rateText(base) ?? NOT_STATED : NOT_STATED}</td>
                    <td className="pm-table__num">{per100 !== null ? <span>{oneDecimal(per100)}<span className="pm-table__sub">per Rs 100</span></span> : <span className="pm-muted">–</span>}</td>
                  </tr>
                  {earn.accelerated.map((a, i) => {
                    const p = pointsPer100(a)
                    return (
                      <tr key={i}>
                        <td data-head="">{a.where}{a.limit ? <span className="pm-table__sub">{a.limit}</span> : null}</td>
                        <td data-label="Bank’s rate">{rateText(a) ?? 'Higher rate; not stated per rupee'}</td>
                        <td className="pm-table__num">{p !== null ? <span>{a.upTo ? 'up to ' : ''}{oneDecimal(p)}<span className="pm-table__sub">per Rs 100</span></span> : <span className="pm-muted">–</span>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <dl className="cr-dl">
                <Row term="Earns nothing on">{earn.excluded.length ? earn.excluded.join('; ') : NOT_STATED}</Row>
                {earn.limits ? <Row term="Limits">{earn.limits}</Row> : null}
                <Row term="What the bank says a point is worth">
                  {values.length ? (
                    <ul className="cr-values">
                      {values.map((v) => (
                        <li key={v.use}>{v.use}: {v.upTo ? 'up to ' : ''}Rs {String(v.rupeesPerPoint)} a point, <strong>{oneDecimal(v.percent)}% back</strong> on ordinary spend</li>
                      ))}
                    </ul>
                  ) : earn.values.length ? 'Stated, but the bank gives no base rate to work it out from' : NOT_STATED}
                </Row>
              </dl>
              {facts && base ? <CardReviewSpend card={card} facts={facts} pointsName={c.pointsName} /> : null}
            </>
          )}
        </section>

        <section className="cr-section" aria-labelledby={id('fees')}>
          <h3 id={id('fees')} className="cr-h3">Fees<Mark tier={fees?.tier === 'reported' ? 'reported' : null} /></h3>
          {!feesKnown ? (
            <p>{NOT_STATED}.</p>
          ) : (
            <dl className="cr-dl">
              <Row term="Joining">{feeText(fees.joining)}</Row>
              <Row term="Annual">{feeText(fees.annual)}</Row>
              <Row term="Waiver">
                {fees.waiver?.spend != null ? <>Renewal fee waived on {rupees(fees.waiver.spend)} of spend in a year</> : fees.waiver?.text ? fees.waiver.text : fees.annual?.amount === 0 ? 'No fee to waive' : 'The bank states no spend that waives it'}
                <Mark tier={fees.waiver && fees.waiver.tier !== fees.tier ? fees.waiver.tier : null} />
              </Row>
            </dl>
          )}
        </section>

        <section className="cr-section" aria-labelledby={id('who')}>
          <h3 id={id('who')} className="cr-h3">Who can get it<Mark tier={elKnown && el.tier === 'reported' ? 'reported' : null} /></h3>
          {c.availability === 'closed' ? <p>Closed to new applicants.<Mark tier={c.availabilityTier} /></p> : null}
          {facts?.cautions.filter((x) => x.kind === 'paused').map((x) => <p key={x.text}>{x.text}<Mark tier={x.tier} /></p>)}
          {!elKnown ? (
            <p>{NO_CRITERIA}</p>
          ) : (
            <dl className="cr-dl">
              {el.inviteOnly ? <Row term="Invitation">By invitation only</Row> : null}
              <Row term="Age">{ageText(el.age) ?? NOT_STATED}</Row>
              <Row term="Income">
                {incomeLines(el.income).length ? incomeLines(el.income).map((l) => <span key={l.who} className="cr-line">{l.who}: {l.text}</span>) : NOT_STATED}
              </Row>
              {el.note ? <Row term="Also">{el.note}</Row> : null}
            </dl>
          )}
        </section>

        <section className="cr-section" aria-labelledby={id('perks')}>
          <h3 id={id('perks')} className="cr-h3">Perks<Mark tier={perksKnown && perks.tier === 'reported' ? 'reported' : null} /></h3>
          {!perksKnown ? (
            <p>{NOT_STATED}.</p>
          ) : (
            <dl className="cr-dl">
              <Row term="Lounges in India">{perks.loungeDomestic ?? NOT_STATED}</Row>
              <Row term="Lounges abroad">{perks.loungeInternational ?? NOT_STATED}</Row>
              <Row term="Foreign currency markup">{perks.forexMarkup === null ? NOT_STATED : perks.forexMarkup === 0 ? 'None' : `${String(perks.forexMarkup)}%`}</Row>
              {perks.other.length ? (
                <Row term="Also">
                  <ul className="cr-values">{perks.other.map((o) => <li key={o}>{o}</li>)}</ul>
                </Row>
              ) : null}
            </dl>
          )}
        </section>
      </div>
    </section>
  )
}
