import Link from 'next/link'
import { bankValues, milesPer100, ordinal, pointsPer100, scoreText, type CardFacts } from '@/lib/guide/calc'
import { formatDate } from '@/lib/guide/calc/format'
import { oneDecimal } from '@/lib/guide/calc/review'
import { data } from '@/lib/guide/client-data'
import { benefitsOf, cardFacts, rankOf, ratingOf, verdictOf } from '@/lib/guide/card-facts-data'
import { CardReviewSpend } from './CardReviewSpend'
import { NOT_STATED, NO_CRITERIA, ageText, feeText, incomeLines, per100Text, rateText, rupees } from './review-words'
import './card-review.css'

/** The page's sections, in order, for the in-page contents line. */
export const SECTION_IDS = {
  rating: 'rating',
  take: 'our-take',
  use: 'getting-the-most',
  earns: 'what-it-earns',
  benefits: 'benefits',
  fees: 'fees',
  who: 'who-can-get-it',
  where: 'where-points-go',
} as const

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="cr-dl__row">
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/**
 * The rating, explicit: the score large, where it ranks, the four parts as
 * labelled bars with their own scores and the reason for each, and one line on
 * what the rating measures. A card we cannot rate says why, in the same place.
 */
export function CardRating({ card }: { card: string }) {
  const c = data.card(card)
  if (!c) return null
  const rating = ratingOf(card)
  const rank = rankOf(card)
  const facts = cardFacts(card)
  const fees = facts?.fees
  const per100 = pointsPer100(facts?.earn && facts.earn.tier !== 'unconfirmed' ? facts.earn.base : null)
  const best = milesPer100(data, facts, card)
  const top = best.airline ?? best.hotel
  const bank = data.bank(c.bank)
  return (
    <section id={SECTION_IDS.rating} className="crt" aria-labelledby="crt-h">
      <div className="crt__top">
        <div className="crt__head">
          <h2 id="crt-h" className="crt__eyebrow">PointsMax rating</h2>
          {rating?.status === 'rated' ? (
            <>
              <p className="crt__score">
                <span className="crt__num">{scoreText(rating.score)}</span>
                <span className="crt__of">out of 5</span>
              </p>
              {rank ? (
                <p className="crt__rank">
                  <Link href="/cards?sort=rating" className="pm-link">{rank.shared ? 'Joint ' : ''}{ordinal(rank.place)} of {rank.of} rated cards</Link>
                </p>
              ) : null}
              {rating.when !== 'today' ? (
                <p className="crt__when">
                  Rated on the transfer rates from {formatDate(rating.when)}, after the change {bank?.name ?? 'the bank'} has announced.
                </p>
              ) : null}
            </>
          ) : (
            <>
              <p className="crt__score"><span className="crt__nr">Not rated</span></p>
              <p className="crt__why-not">{rating?.status === 'not-rated' ? rating.reason : 'We have no facts for this card.'}</p>
            </>
          )}
        </div>
        <dl className="crt__glance">
          <div>
            <dt>Annual fee</dt>
            <dd>{fees && fees.tier !== 'unconfirmed' ? feeText(fees.annual) : NOT_STATED}</dd>
            {fees && fees.tier !== 'unconfirmed' && fees.waiver?.spend != null && fees.annual?.amount ? <dd className="crt__sub">Waived at {rupees(fees.waiver.spend)} a year</dd> : null}
          </div>
          <div>
            <dt>Earns</dt>
            <dd>{per100 !== null ? per100Text(per100) : facts?.earn?.tier === 'unconfirmed' ? 'Not confirmed' : NOT_STATED}</dd>
            {per100 !== null ? <dd className="crt__sub">{c.pointsName}, ordinary spend</dd> : null}
          </div>
          <div>
            <dt>{top?.programme.kind === 'hotel' ? 'Hotel points' : 'Miles'}</dt>
            <dd>{top ? per100Text(top.perHundred) : 'None we can work out'}</dd>
            {top ? <dd className="crt__sub">in {top.programme.name}</dd> : null}
          </div>
        </dl>
      </div>
      {rating?.status === 'rated' ? (
        <ul className="crt__parts" aria-label="The four parts of the rating">
          {rating.parts.map((p) => (
            <li key={p.key} className="crt__part">
              <span className="crt__label">{p.label}<span className="crt__weight"> {Math.round(p.weight * 100)}%</span></span>
              <span className="crt__bar" aria-hidden><span style={{ width: `${Math.max(2, (p.score / 5) * 100)}%` }} /></span>
              <span className="crt__pscore"><span className="pm-sr">{p.label}: </span>{oneDecimal(p.score)}<span className="pm-sr"> out of 5</span></span>
              <span className="crt__why">{p.detail}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="crt__measure">
        The rating scores how well a card turns spend into airline miles and hotel points, from four parts with fixed weights. Cashback, insurance and service are not in it.{' '}
        <Link href="/how-we-check#how-we-rate" className="pm-link">How we rate</Link>
      </p>
    </section>
  )
}

/** Our take, why you would want it, what holds it back, and getting the most from it. */
export function CardVerdict({ card }: { card: string }) {
  const c = data.card(card)
  if (!c) return null
  const v = verdictOf(card)
  return (
    <>
      <section id={SECTION_IDS.take} className="cv cv-take" aria-labelledby="cv-take-h">
        <h2 id="cv-take-h" className="pm-h2">Our take</h2>
        {v.bestFor ? <p className="cv-best"><span className="cv-best__label">Best for</span> {v.bestFor}</p> : null}
        <div className="cv-take__text">
          {v.take.map((t) => <p key={t}>{t}</p>)}
        </div>
      </section>

      {v.pros.length || v.cons.length ? (
        <section className="cv cv-pc" aria-label="For and against">
          <div className="cv-pc__col" data-kind="pro">
            <h2 className="cv-h">Why you would want it</h2>
            {v.pros.length ? (
              <ul className="cv-list">{v.pros.map((p) => <li key={p.text}>{p.text}</li>)}</ul>
            ) : <p className="cv-none">Nothing stands out in the facts we hold.</p>}
          </div>
          <div className="cv-pc__col" data-kind="con">
            <h2 className="cv-h">What holds it back</h2>
            {v.cons.length ? (
              <ul className="cv-list">{v.cons.map((p) => <li key={p.text}>{p.text}</li>)}</ul>
            ) : <p className="cv-none">Nothing in the facts we hold.</p>}
          </div>
        </section>
      ) : null}

      {v.tips.length ? (
        <section id={SECTION_IDS.use} className="cv cv-use" aria-labelledby="cv-use-h">
          <h2 id="cv-use-h" className="pm-h2">Getting the most from it</h2>
          <ol className="cv-steps">{v.tips.map((t) => <li key={t.text}>{t.text}</li>)}</ol>
        </section>
      ) : null}
    </>
  )
}

/** What it earns: the bank's rates, what earns nothing, limits, the bank's own point values and a year at a monthly spend. */
export function CardEarns({ card }: { card: string }) {
  const c = data.card(card)
  if (!c) return null
  const facts: CardFacts | null = cardFacts(card)
  const earn = facts?.earn ?? null
  const base = earn && earn.tier !== 'unconfirmed' ? earn.base : null
  const per100 = pointsPer100(base)
  const values = bankValues(facts)
  return (
    <section id={SECTION_IDS.earns} className="cr-section" aria-labelledby="cr-earns">
      <h2 id="cr-earns" className="pm-h2">What it earns</h2>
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
          {facts && base && per100 !== null ? <CardReviewSpend card={card} facts={facts} pointsName={c.pointsName} /> : null}
        </>
      )}
    </section>
  )
}

/** Benefits as a holder would list them, each with its condition; "Not stated by the bank" where the bank says nothing. */
export function CardBenefitsSection({ card }: { card: string }) {
  const b = benefitsOf(card)
  return (
    <section id={SECTION_IDS.benefits} className="cr-section" aria-labelledby="cr-benefits">
      <h2 id="cr-benefits" className="pm-h2">Benefits</h2>
      <dl className="cr-dl cb">
        {b.lounges.map((l) => <Row key={l.term} term={l.term}><span data-none={l.text === NOT_STATED ? '' : undefined}>{l.text}</span></Row>)}
        <Row term={b.forex.term}><span data-none={b.forex.text === NOT_STATED ? '' : undefined}>{b.forex.text}</span></Row>
        <Row term="Milestones">
          {b.milestones.length ? (
            <ul className="cb-list">
              {b.milestones.map((m, i) => (
                <li key={i}><strong>{m.term}:</strong> {m.text}{m.note ? <span className="cb-note">{m.note}</span> : null}</li>
              ))}
            </ul>
          ) : <span data-none="">{NOT_STATED}</span>}
        </Row>
        <Row term="Welcome and renewal">
          {b.welcome.length ? (
            <ul className="cb-list">
              {b.welcome.map((m, i) => (
                <li key={i}>{m.term !== 'Welcome' && m.term !== 'Welcome and renewal' ? <strong>{m.term}:</strong> : null} {m.text}{m.note ? <span className="cb-note">{m.note}</span> : null}</li>
              ))}
            </ul>
          ) : <span data-none="">{NOT_STATED}</span>}
        </Row>
        <Row term="Also">
          {b.other.length ? <ul className="cb-list">{b.other.map((o) => <li key={o.text}>{o.text}</li>)}</ul> : <span data-none="">{NOT_STATED}</span>}
        </Row>
      </dl>
    </section>
  )
}

export function CardFees({ card }: { card: string }) {
  const facts = cardFacts(card)
  const fees = facts?.fees ?? null
  const feesKnown = fees && fees.tier !== 'unconfirmed'
  return (
    <section id={SECTION_IDS.fees} className="cr-section" aria-labelledby="cr-fees">
      <h2 id="cr-fees" className="pm-h2">Fees</h2>
      {!feesKnown ? (
        <p>{NOT_STATED}.</p>
      ) : (
        <dl className="cr-dl">
          <Row term="Joining">{feeText(fees.joining)}</Row>
          <Row term="Annual">{feeText(fees.annual)}</Row>
          <Row term="Waiver">
            {fees.waiver?.spend != null ? <>Renewal fee waived on {rupees(fees.waiver.spend)} of spend in a year</> : fees.waiver?.text ? fees.waiver.text : fees.annual?.amount === 0 ? 'No fee to waive' : 'The bank states no spend that waives it'}
          </Row>
        </dl>
      )}
    </section>
  )
}

export function CardWho({ card }: { card: string }) {
  const c = data.card(card)
  if (!c) return null
  const facts = cardFacts(card)
  const el = facts?.eligibility ?? null
  const elKnown = el && el.tier !== 'unconfirmed' && (el.inviteOnly !== null || el.age || el.income || el.note)
  return (
    <section id={SECTION_IDS.who} className="cr-section" aria-labelledby="cr-who">
      <h2 id="cr-who" className="pm-h2">Who can get it</h2>
      {c.availability === 'closed' ? <p>Closed to new applicants.</p> : null}
      {facts?.cautions.filter((x) => x.kind === 'paused').map((x) => <p key={x.text}>{x.text}</p>)}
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
  )
}
