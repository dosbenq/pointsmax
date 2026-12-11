import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/shell/SiteShell'
import { bankCards, bankChanges, bankHowItWorks, bankProgrammes } from '@/components/banks/model'
import { CardPic } from '@/components/ui/CardPic'
import { Emblem } from '@/components/ui/Emblem'
import { TransitionLink } from '@/components/ui/view-transitions'
import { vtStyle } from '@/components/ui/vt-names'
import { bankShortName, bankStats } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { siteOrigin } from '@/config/site'
import { pageMetadata } from '@/lib/seo/meta'
import { breadcrumbList, crumbs, JsonLd } from '@/lib/seo/structured-data'
import '@/components/banks/banks.css'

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
  return pageMetadata({
    title: `How ${bank.name} card points transfer | PointsMax`,
    description: `How ${bankShortName(bank.name)} points move to airlines and hotels: the ${formatNumber(s.cards)} cards we track, the ${formatNumber(s.programmes)} programmes they reach, the limits, the transfer times and any announced change.`,
    path: `/banks/${slug}`,
  })
}

/** A bank: how its transfers work (sentences from the data), its cards, and the programmes it reaches. */
export default async function BankPage({ params }: Props) {
  const { slug } = await params
  const bank = data.bank(slug)
  if (!bank) notFound()
  const short = bankShortName(bank.name)
  const cards = bankCards(data, slug)
  const programmes = bankProgrammes(data, slug)
  const reached = programmes.reduce((n, g) => n + g.programmes.length, 0)
  // When every card reaches every programme, a count on each row says nothing.
  const uniform = programmes.every((g) => g.programmes.every((x) => x.cards === cards.length))
  const trail = crumbs.bank(data, slug)

  return (
    <SiteShell current="/banks">
      {trail ? <JsonLd data={breadcrumbList(siteOrigin(), trail)} /> : null}
      <div className="pm-page">
        <div className="pm-pagehead">
          <p className="pm-muted bk-crumb"><Link href="/cards" className="pm-link">Cards</Link> · <Link href="/banks" className="pm-link">Banks</Link></p>
          <h1 className="pm-display">{bank.name}</h1>
        </div>

        <section aria-labelledby="bk-how" className="bk-section bk-how">
          <h2 id="bk-how" className="pm-h2">How {short} transfers work</h2>
          {bankHowItWorks(data, slug).map((s) => <p key={s}>{s}</p>)}
          <p className="bk-links">
            <Link href={`/cards?bank=${slug}`} className="pm-link">{short} cards on the cards page</Link>
            {bankChanges(data, slug).length ? <> · <Link href="/changes" className="pm-link">Announced changes</Link></> : null}
          </p>
        </section>

        <section aria-labelledby="bk-cards" className="bk-section">
          <h2 id="bk-cards" className="pm-h2">{short} cards</h2>
          <ul className="bk-cards">
            {cards.map(({ card, programmes: n }) => (
              <li key={card.slug}>
                <TransitionLink href={`/cards/${card.slug}`} className="bk-card pm-grow">
                  <CardPic card={card} style={vtStyle('card', card.slug)} />
                  <span className="bk-card__name">{card.name}</span>
                </TransitionLink>
                <p className="bk-card__meta">{card.pointsName}</p>
                <p className="bk-card__meta">{n ? `Reaches ${formatNumber(n)} ${n === 1 ? 'programme' : 'programmes'}` : 'No airline or hotel transfers'}</p>
              </li>
            ))}
          </ul>
        </section>

        {reached ? (
          <section aria-labelledby="bk-progs" className="bk-section">
            <h2 id="bk-progs" className="pm-h2">Where {short} points go</h2>
            <p className="bk-lead">{formatNumber(reached)} {reached === 1 ? 'programme' : 'programmes'}{uniform ? `; every ${short} card reaches each one.` : `, and how many ${short} cards reach each.`}</p>
            <div className="bk-groups">
              {programmes.map((g) => (
                <section key={g.group} aria-label={g.group} className="bk-group">
                  <h3 className="bk-group__title">{g.group}</h3>
                  <ul>
                    {g.programmes.map(({ programme: p, cards: n }) => (
                      <li key={p.slug}>
                        <Link href={`/programs/${p.slug}`} className="bk-prog">
                          <Emblem slug={p.slug} size={28} />
                          <span className="bk-prog__name">{p.name}</span>
                          {uniform ? <span /> : <span className="bk-prog__n">{formatNumber(n)} {n === 1 ? 'card' : 'cards'}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </SiteShell>
  )
}
