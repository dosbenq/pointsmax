import Link from 'next/link'
import { categoryOf } from '@/lib/money/payees'
import type { Month } from '@/lib/money/model'
import { Amount } from './amount'
import { Line } from './look'
import { useRegion, useWords } from './region'

const Go = () => <svg className="mo-door__go" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h13M12 5.5l6.5 6.5-6.5 6.5" /></svg>

/** What a figure on this page leads to next: a calculator, or the card that pays best for it. */
export function Doorways({ month, invested, example, only }: { month?: Month; /** Put in each month, in paise. */ invested?: number; example: boolean; only?: 'cards' | 'plans' }) {
  const write = useWords()
  const { base, id } = useRegion()
  const us = id === 'us'
  const query = (plan?: string) => {
    const q = new URLSearchParams({ ...(plan ? { plan } : {}), ...(example ? { example: '1' } : {}) }).toString()
    return q ? `?${q}` : ''
  }
  const top = month?.categories.filter((c) => c.spent > 0 && categoryOf(c.id).group === 'everyday').sort((a, b) => b.spent - a.spent)[0]
  return (
    <section className="mo-section" aria-labelledby="mo-door-h">
      <h2 id="mo-door-h" className="pm-h2">{only === 'cards' ? 'Get more back for it' : only === 'plans' ? 'Try another plan' : 'Make it go further'}</h2>
      <div className="mo-doors">
        {only === 'cards' ? null : (
          <>
            <Link href={`${base}/calculators${query('fund')}`} className="mo-door" data-tone="jade">
              <Line d="M4 18l5.5-6 4 3.5L20 8M15 8h5v5" size={22} />
              <strong>{invested ? <>What <Amount paise={invested} /> a month could become</> : us ? 'What saving each month could become' : 'What a monthly SIP could become'}</strong>
              <span>{us ? 'Index fund' : 'Mutual fund'} calculator</span><Go />
            </Link>
            <Link href={`${base}/calculators${query(us ? 'k401' : 'ppf')}`} className="mo-door" data-tone="blue">
              <Line d="M12 3l7.5 3v5.5c0 4.7-3.2 8-7.5 9.5-4.3-1.5-7.5-4.8-7.5-9.5V6L12 3zM9 12l2 2 4-4" size={22} />
              <strong>{us ? '401(k), IRA, HSA or savings' : 'PPF, NPS, EPF or a fixed deposit'}</strong>
              <span>See what each one comes to</span><Go />
            </Link>
          </>
        )}
        {only === 'plans' ? null : (
          <Link href={`${base}/cards${query()}`} className="mo-door" data-tone="amber">
            <Line d="M3 6h18v12H3zM3 10h18M7 14.5h4" size={22} />
            <strong>{top ? <>The best card for <Amount paise={top.spent} /> of {write.category(top.id).toLowerCase()}</> : 'The best card for how you spend'}</strong>
            <span>Cards matched to your spending</span><Go />
          </Link>
        )}
      </div>
    </section>
  )
}
