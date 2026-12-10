import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { CSSProperties } from 'react'
import { BankCards, BankChanges, BankCoverage, BankProgrammeWall, BankStatTiles } from '@/components/cards/BankSections'
import { bankHowItWorks, bankCardsByReach } from '@/components/cards/facts'
import '@/components/cards/cards.css'
import '@/components/cards/index.css'
import { CardDeck } from '@/components/guide/art/cards/CardExtras'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { ExplainedLinkRow } from '@/components/ui/editorial'
import { Container, Surface } from '@/components/ui/Surface'
import { bankShortName, bankStats, formatDate, formatNumber } from '@/lib/guide/calc'
import { bankAccent } from '@/lib/guide/accents'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'

export const dynamicParams = false

export function generateStaticParams() {
  return data.banks.map((b) => ({ slug: b.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const bank = data.bank(slug)
  if (!bank) return {}
  const s = bankStats(data, slug)
  return guideMetadata({
    title: `${bank.name} cards and transfer partners | PointsMax`,
    description: `How ${bankShortName(bank.name)} points move to airlines and hotels: ${s.cards} cards we track, ${s.programmes} programmes reached, the caps and minimums, and announced changes.`,
    path: `/banks/${slug}`,
    sample: false,
  })
}

export default async function BankPage({ params }: Props) {
  const { slug } = await params
  const bank = data.bank(slug)
  if (!bank) notFound()
  const short = bankShortName(bank.name)
  const accent = bankAccent(slug)
  const how = bankHowItWorks(data, slug)
  const ranked = bankCardsByReach(data, slug)
  const deck = ranked.map((r) => data.card(r.slug)).filter((c) => c?.art).slice(0, 4).map((c) => c!.slug).reverse()
  const hasChanges = bankStats(data, slug).changes > 0
  const others = data.banks.filter((b) => b.slug !== slug)

  return (
    <GuideShell sample={false} current="/cards" surface="night">
      <Surface tone="night" pad="none" className="pmc-bhero pm-accent" style={{ '--accent': accent } as CSSProperties}>
        <Container className="pmc-bhero__grid">
          <div>
            <nav aria-label="Breadcrumb" className="pmc-crumbs">
              <Link href="/cards">Cards</Link>
              <span aria-hidden>/</span>
              <Link href="/banks">Banks</Link>
            </nav>
            <h1 className="pmc-hero__name">{bank.name}</h1>
            <div className="pmc-how">{how.map((s) => <p key={s}>{s}</p>)}</div>
            <p className="pmc-hero__checked">Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time> · <Link href="/how-we-check">How we check</Link></p>
          </div>
          {deck.length ? <div className="pmc-bhero__deck" aria-hidden><CardDeck slugs={deck} width={230} spread={9} /></div> : null}
        </Container>
        <Container className="relative"><BankStatTiles bank={slug} /></Container>
      </Surface>

      <Surface tone="paper" pad="tight" aria-labelledby="bank-cards-h">
        <Container>
          <p className="pm-label">{short} cards</p>
          <h2 id="bank-cards-h" className="pmc-h2">Ranked by reach</h2>
          <p className="pmc-lead">Every {short} card we track, the most programmes first. Open one to see what a balance becomes within its caps.</p>
          <div className="mt-8"><BankCards bank={slug} /></div>
        </Container>
      </Surface>

      <Surface tone="paper-deep" pad="tight" aria-labelledby="bank-progs-h">
        <Container>
          <div className="pmc-anatomy">
            <div className="pmc-anatomy__panel">
              <p className="pm-label">Where {short} points go</p>
              <h2 id="bank-progs-h" className="pmc-h2">{formatNumber(bankStats(data, slug).programmes)} programmes across its cards</h2>
              <BankProgrammeWall bank={slug} />
            </div>
            <div className="pmc-fit">
              <p className="pm-label">Alliance coverage</p>
              <p className="pmc-fit__intro">Programmes any {short} card reaches, of those we track in each group.</p>
              <BankCoverage bank={slug} />
            </div>
          </div>
        </Container>
      </Surface>

      {hasChanges ? (
        <Surface tone="paper" pad="tight" aria-labelledby="bank-changes-h">
          <Container>
            <p className="pm-label">Announced</p>
            <h2 id="bank-changes-h" className="pmc-h2">What {short} is changing</h2>
            <BankChanges bank={slug} />
          </Container>
        </Surface>
      ) : null}

      <Surface tone="paper" pad="tight" aria-label="Onward">
        <Container className="pmc-tail">
          <ExplainedLinkRow
            title="Onward"
            links={[
              { href: `/cards?bank=${slug}`, label: `${short} cards on the card wall`, reason: 'Filter them further by programme, alliance or announced change' },
              ...(hasChanges ? [{ href: '/changes', label: 'Every announced change', reason: 'All banks, with before and after' }] : []),
              { href: '/wallet', label: 'Your wallet', reason: `Add ${short} cards you hold and see combined reach within every cap` },
            ]}
          />
          <ExplainedLinkRow
            title="Other banks"
            links={others.map((b) => {
              const s = bankStats(data, b.slug)
              return {
                href: `/banks/${b.slug}`,
                label: b.name,
                reason: `${formatNumber(s.cards)} cards, ${formatNumber(s.programmes)} programmes`,
                media: <span className="pmc-bankdot pm-accent" style={{ '--accent': bankAccent(b.slug) } as CSSProperties} aria-hidden />,
              }
            })}
          />
        </Container>
      </Surface>
    </GuideShell>
  )
}
