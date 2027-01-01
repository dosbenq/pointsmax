import { monthName } from '@/lib/money/dates'
import type { Facts } from '@/lib/money/model'
import { Amount } from './amount'

const DAYS = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays']

/** Small true things about a year, each one a sentence. */
export function GoodToKnow({ facts }: { facts: Facts }) {
  const { favourite, weekday, quietDays, lightest } = facts
  const items = [
    favourite ? { head: `${favourite.count} times`, line: <>you paid {favourite.name}, the most of any place. It came to <Amount paise={favourite.spent} />.</> } : null,
    weekday ? { head: DAYS[weekday.day], line: `are your spending day: ${Math.round(weekday.share * 100)}% of everyday money goes then.` } : null,
    quietDays > 0 ? { head: `${quietDays} ${quietDays === 1 ? 'day' : 'days'}`, line: 'went by without a single payment.' } : null,
    lightest ? { head: monthName(lightest.month), line: <>was your lightest month, with <Amount paise={lightest.out} /> going out.</> } : null,
  ].filter((x) => x !== null)
  if (!items.length) return null
  return (
    <section aria-labelledby="mo-know-h">
      <h2 id="mo-know-h" className="pm-h2">Your year in passing</h2>
      <ul className="pm-panel mo-facts">
        {items.map((f, i) => <li key={i}><strong>{f.head}</strong> <span>{f.line}</span></li>)}
      </ul>
    </section>
  )
}
