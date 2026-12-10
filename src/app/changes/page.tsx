import Link from 'next/link'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { CardObject } from '@/components/ui/CardObject'
import { Container, Surface } from '@/components/ui/Surface'
import { formatDate, todayISO } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'Announced changes | PointsMax',
    description: 'Transfer rate, fee and pooling changes Indian banks have announced, by date.',
    path: '/changes',
    sample: false,
  })
}

const KIND = { transfer: 'Transfer rates', fee: 'Annual fee', pooling: 'Combining points' } as const

/**
 * A plain, real list of every announced change, by date. The changes feature
 * agent replaces this with before/after figures and a countdown.
 */
export default function ChangesPage() {
  const today = todayISO()
  const dates = [...new Set(data.data.notices.map((n) => n.effective))].sort()
  return (
    <GuideShell sample={false} current="/changes" surface="night">
      <Surface tone="night" pad="tight">
        <Container>
          <p className="pm-label text-accent">Changes</p>
          <h1 className="mt-5 max-w-[48rem] font-display text-g-h1 font-light [font-variation-settings:'opsz'_144]">What banks have announced, and when it takes effect.</h1>
          <p className="mt-6 max-w-[38rem] text-g-lead text-fg-soft">Rates checked {formatDate(RATES_CHECKED)}. Each card page shows today&apos;s numbers and the numbers after its change.</p>
        </Container>
      </Surface>
      <Container className="pt-section-tight">
        <ol className="space-y-14">
          {dates.map((d) => (
            <li key={d}>
              <h2 className="font-display text-g-h2 text-fg">{d > today ? 'From' : 'Since'} {formatDate(d)}</h2>
              <ul className="mt-6 divide-y divide-rule border-y border-rule">
                {data.data.notices.filter((n) => n.effective === d).map((n) => (
                  <li key={`${n.kind}-${n.text}`} className="grid gap-4 py-5 sm:grid-cols-[10rem_1fr] sm:gap-8">
                    <div className="flex flex-wrap gap-3">
                      {n.cards.map((c) => {
                        const card = data.card(c)
                        return card ? (
                          <Link key={c} href={`/cards/${c}`} className="pm-co-host block" aria-label={card.name}>
                            <CardObject card={card} size="sm" />
                          </Link>
                        ) : null
                      })}
                    </div>
                    <div>
                      <p className="pm-label">{KIND[n.kind]}</p>
                      <p className="mt-1.5 font-display text-[1.1875rem] text-fg">{n.cards.map((c) => data.card(c)?.name).join(', ')}</p>
                      <p className="mt-2 text-g-body text-fg-soft">{n.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Container>
    </GuideShell>
  )
}
