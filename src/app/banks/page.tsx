import Link from 'next/link'
import type { CSSProperties } from 'react'
import { bankCardsByReach, bankHowItWorks } from '@/components/cards/facts'
import '@/components/cards/cards.css'
import '@/components/cards/index.css'
import { CardDeck } from '@/components/guide/art/cards/CardExtras'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { Container, Surface } from '@/components/ui/Surface'
import { bankShortName, bankStats, formatDate, formatNumber } from '@/lib/guide/calc'
import { bankAccent } from '@/lib/guide/accents'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'Banks | PointsMax',
    description: 'The six Indian banks whose card points move to airline and hotel programmes: their cards, the programmes they reach, and how their caps work.',
    path: '/banks',
    sample: false,
  })
}

export default function BanksPage() {
  return (
    <GuideShell sample={false} current="/cards" surface="night">
      <Surface tone="night" pad="none" className="pmc-ihero">
        <Container>
          <nav aria-label="Breadcrumb" className="pmc-crumbs"><Link href="/cards">Cards</Link></nav>
          <h1 className="pmc-ihero__title">Banks</h1>
          <p className="pmc-lead">Each bank sets its own rules: which partners, at what rate, and how much may move in a month or a year. Here are the {formatNumber(data.banks.length)} we track, with what their cards reach.</p>
          <p className="pmc-hero__checked">Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time> · <Link href="/how-we-check">How we check</Link></p>
        </Container>
      </Surface>
      <Surface tone="paper" pad="tight">
        <Container>
          <ul className="pmc-banktiles">
            {data.banks.map((b) => {
              const s = bankStats(data, b.slug)
              const deck = bankCardsByReach(data, b.slug).map((r) => data.card(r.slug)).filter((c) => c?.art).slice(0, 3).map((c) => c!.slug).reverse()
              return (
                <li key={b.slug}>
                  <Link href={`/banks/${b.slug}`} className="pmc-banktile pm-accent" style={{ '--accent': bankAccent(b.slug) } as CSSProperties}>
                    <div>
                      <h2 className="pmc-banktile__name">{b.name}</h2>
                      <p className="pmc-banktile__facts">
                        {formatNumber(s.cards)} {s.cards === 1 ? 'card' : 'cards'} · {formatNumber(s.programmes)} {s.programmes === 1 ? 'programme' : 'programmes'}
                        {s.changes ? ` · ${formatNumber(s.changes)} announced ${s.changes === 1 ? 'change' : 'changes'}` : ''}
                      </p>
                      <p className="pmc-banktile__facts">{bankHowItWorks(data, b.slug)[1]}</p>
                      <span className="pmc-bankgroup__link mt-2" aria-hidden>About {bankShortName(b.name)} <span>→</span></span>
                    </div>
                    {deck.length ? <div className="pmc-banktile__deck" aria-hidden><CardDeck slugs={deck} width={120} spread={9} sheen={false} /></div> : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </Container>
      </Surface>
    </GuideShell>
  )
}
