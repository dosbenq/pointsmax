import { formatDate, formatNumber, ratioText, transfer, unitWord, type DataIndex } from '@/lib/guide/calc'
import { StatusMark } from '@/components/ui/StatusMark'
import { allowanceSentences, groupName, type CardChange } from './model'

/** "60,000 miles", or "up to 60,000 miles" when partners in one band differ (a programme's own limit). */
function figure(index: DataIndex, card: string, programmes: string[], points: number, when: string): { text: string; unit: string } {
  const results = programmes.map((p) => ({ miles: transfer(index, card, p, points, when).miles, kind: index.programme(p)?.kind ?? 'airline' }))
  const most = Math.max(...results.map((r) => r.miles))
  const same = results.every((r) => r.miles === most)
  const kinds = new Set(results.map((r) => r.kind))
  const unit = kinds.size > 1 ? 'miles or points' : unitWord([...kinds][0], most)
  return { text: `${same ? '' : 'up to '}${formatNumber(most)}`, unit }
}

function names(index: DataIndex, programmes: string[]): string {
  return programmes.map((p) => index.programme(p)?.shortName ?? p).join(', ')
}

/**
 * A card's announced rate change as one plain table: each group of partners
 * that share a rate, the rate today and from the date, and (with a balance)
 * what that balance becomes on each side of the date within the limits.
 * Then one sentence per allowance. Every figure is transfer().
 */
export function ChangeTable({ index, change, points, id }: { index: DataIndex; change: CardChange; points: number | null; id: string }) {
  const from = `From ${formatDate(change.effective)}`
  const pointsName = index.card(change.card)?.pointsName ?? 'points'
  return (
    <>
      <table className="pm-table ch-table" aria-describedby={`${id}-cap`}>
        <caption id={`${id}-cap`} className="pm-sr">
          {index.card(change.card)?.name} rates today and {from.toLowerCase()}{points ? `, with ${formatNumber(points)} ${pointsName}` : ''}
        </caption>
        <thead>
          <tr>
            <th scope="col">Partners</th>
            <th scope="col">Today</th>
            <th scope="col">{from}</th>
          </tr>
        </thead>
        <tbody>
          {change.bands.map((band) => {
            const today = points ? figure(index, change.card, band.programmes, points, 'today') : null
            const after = points && band.after ? figure(index, change.card, band.programmes, points, change.effective) : null
            return (
              <tr key={band.key}>
                <td data-head="">
                  <span className="ch-group">{groupName(band.group)}{band.tier === 'reported' ? <> <StatusMark tier="reported" /></> : null}</span>
                  <span className="ch-names">{names(index, band.programmes)}</span>
                </td>
                <td data-label="Today">
                  <span className="pm-num ch-rate">{ratioText(band.before)}</span>
                  {today ? <span className="ch-fig"><span className="pm-num">{today.text}</span> {today.unit}</span> : null}
                </td>
                <td data-label={from}>
                  {band.after ? (
                    <>
                      <span className="pm-num ch-rate">{ratioText(band.after)}</span>
                      {after ? <span className="ch-fig"><span className="pm-num">{after.text}</span> {after.unit}</span> : null}
                    </>
                  ) : (
                    <span className="ch-none">No new rate stated, so no figure</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {change.allowances.length ? (
        <ul className="ch-limits">
          {allowanceSentences(index, change).map((s) => <li key={s}>{s}</li>)}
        </ul>
      ) : null}
    </>
  )
}
