'use client'

import Link from 'next/link'
import { useState } from 'react'
import { EXAMPLE_MONTHLY_SPEND, yearPicture, type CardFacts } from '@/lib/guide/calc'
import { formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { LiveRegion } from '@/components/ui/live-region'
import { StatusMark } from '@/components/ui/StatusMark'
import { PointsField } from '@/components/wallet/PointsField'
import { per100Text, rupees } from './review-words'

const GROUP_LABEL: Record<string, string> = { Unaligned: 'Other airlines', Hotels: 'Hotels' }

/**
 * "A year on this card": a monthly spend field (an example to start) and what a
 * year of it earns at the base rate, the milestones it reaches, the miles in
 * the best programme of each group within the bank's limits, and the fee.
 * The server renders the example; typing recomputes with the engine.
 */
export function CardReviewSpend({ card, facts, pointsName }: { card: string; facts: CardFacts; pointsName: string }) {
  const [monthly, setMonthly] = useState<number | null>(EXAMPLE_MONTHLY_SPEND)
  const typed = monthly !== EXAMPLE_MONTHLY_SPEND
  const y = yearPicture(data, facts, card, monthly ?? 0)
  if (!y) return null
  const counted = y.milestones.filter((m) => m.counted && m.milestone.spend !== null)
  // Announce the best alliance airline (comparable miles); a card without one, its best row.
  const alliance = y.rows.filter((r) => r.rate.group === 'Star Alliance' || r.rate.group === 'oneworld' || r.rate.group === 'SkyTeam')
  const top = [...(alliance.length ? alliance : y.rows)].sort((a, b) => b.miles - a.miles)[0]
  const live = monthly
    ? `${formatNumber(y.totalPoints)} ${pointsName} a year${top ? `; ${formatNumber(top.miles)} ${unitWord(top.rate.programme.kind, top.miles)} in ${top.rate.programme.name}` : ''}.`
    : ''

  return (
    <div className="cr-year">
      <h4 className="cr-h4">A year on this card</h4>
      <div className="cr-year__field">
        <label htmlFor={`cr-spend-${card}`} className="pm-fieldlabel">Your spend a month, in rupees</label>
        <PointsField id={`cr-spend-${card}`} value={monthly} onChange={setMonthly} placeholder="Type a monthly spend" aria-describedby={`cr-spend-note-${card}`} />
        <p id={`cr-spend-note-${card}`} className="cr-note">
          {typed ? 'Ordinary spend at the base rate.' : `${rupees(EXAMPLE_MONTHLY_SPEND)} a month is an example. Type your own.`}
        </p>
      </div>
      <LiveRegion text={live} />
      {monthly ? (
        <>
          <p className="cr-year__total">
            <span className="pm-num">{formatNumber(y.totalPoints)}</span> {pointsName} in a year
            <span className="cr-note"> {formatNumber(y.basePoints)} at the base rate{y.bonusPoints ? <>, {formatNumber(y.bonusPoints)} from milestones</> : null}, on {rupees(y.annual)} of spend</span>
          </p>
          {counted.length ? (
            <ul className="cr-milestones">
              {counted.map((m, i) => (
                <li key={i} data-reached={m.times > 0 ? '' : undefined}>
                  <span className="cr-milestones__mark" aria-hidden>{m.times > 0 ? '✓' : '–'}</span>
                  <span>
                    <span className="pm-sr">{m.times > 0 ? 'Reached: ' : 'Not reached: '}</span>
                    {rupees(m.milestone.spend!)} {m.milestone.period === 'year' ? 'in a year' : m.milestone.period === 'quarter' ? 'in a quarter' : 'in a month'}: {m.milestone.reward}
                    {m.times > 1 ? <> ({m.times} times)</> : null}
                    {m.milestone.tier !== 'confirmed' ? <> <StatusMark tier={m.milestone.tier} /></> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {y.rows.length ? (
            <table className="pm-table cr-table">
              <caption className="pm-sr">What a year of points becomes, best programme in each group</caption>
              <thead>
                <tr>
                  <th scope="col">Programme</th>
                  <th scope="col">Rate</th>
                  <th scope="col" className="pm-table__num">In a year</th>
                </tr>
              </thead>
              <tbody>
                {y.rows.map((r) => (
                  <tr key={r.rate.programme.slug}>
                    <td data-head="">
                      <Link href={`/programs/${r.rate.programme.slug}`} className="pm-link">{r.rate.programme.name}</Link>
                      <span className="pm-table__sub">{GROUP_LABEL[r.rate.group] ?? r.rate.group}</span>
                    </td>
                    <td data-label="Rate">
                      <span>{r.rate.ratio ? <span className="pm-num">{ratioText(r.rate.ratio)}</span> : 'Earned directly'}{r.rate.tier !== 'confirmed' ? <> <StatusMark tier={r.rate.tier} /></> : null}</span>
                      <span className="cr-limit">{per100Text(r.rate.perHundred)}</span>
                      {r.limitedBy ? <span className="cr-limit">Held back by a limit of {formatNumber(r.limitedBy.amount)} {r.limitedBy.counts === 'programme_units' ? r.limitedBy.unit : pointsName} {r.limitedBy.period === 'month' ? 'a month' : 'a year'}</span> : null}
                    </td>
                    <td className="pm-table__num pm-table__big">
                      <span>{formatNumber(r.miles)} <span className="pm-table__sub">{unitWord(r.rate.programme.kind, r.miles)}</span></span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {y.fee ? (
            <p className="cr-year__fee">
              {y.fee.annual === 0 ? 'No annual fee.' : y.fee.waived ? <>Annual fee of {rupees(y.fee.annual)}: <strong>waived</strong> at this spend.</> : <>Annual fee of {rupees(y.fee.annual)}: {y.fee.waiverSpend !== null ? <>not waived at this spend (needs {rupees(y.fee.waiverSpend)} a year).</> : 'no spend waives it.'}</>}
              {y.fee.tier !== 'confirmed' ? <> <StatusMark tier={y.fee.tier} /></> : null}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
