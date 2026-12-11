import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/shell/SiteShell'
import { AwardPrices } from '@/components/programs/AwardPrices'
import { ProgrammeCards } from '@/components/programs/ProgrammeCards'
import { Emblem } from '@/components/ui/Emblem'
import { asOfText, type ProgrammeProfile } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { programmeProfile } from '@/lib/guide/programme-profiles-data'
import { cardsReaching } from '@/lib/seo/og-content'
import { pageMetadata } from '@/lib/seo/meta'
import { allianceLabel } from '@/lib/guide/words'
import { STORAGE_KEY } from '@/lib/guide/store/wallet-keys'
import '@/components/programs/programs.css'

export const dynamicParams = false

export function generateStaticParams() {
  return data.programmes.map((p) => ({ slug: p.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const p = data.programme(slug)
  if (!p) return {}
  const prof = programmeProfile(slug)
  const { cards } = cardsReaching(data, slug)
  const what = p.kind === 'hotel' ? 'what a night costs' : 'flights from India and award prices'
  return pageMetadata({
    title: `${p.name}: ${what} | PointsMax`,
    description: `${prof?.intro ?? p.name} ${cards.length ? `${cards.length === 1 ? 'One Indian card transfers' : `${cards.length} Indian cards transfer`} here.` : ''}`.trim(),
    path: `/programs/${slug}`,
  })
}

const CHART_UNREAD = "We have not been able to read this programme's current chart."

function Rules({ prof }: { prof: ProgrammeProfile }) {
  const miles = prof.kind === 'hotel' ? 'Points' : 'Miles'
  const items: [string, string | null][] = [
    [`When ${miles.toLowerCase()} expire`, prof.rules.expiry],
    ['Family pooling', prof.rules.pooling],
    ['Stopovers', prof.rules.stopovers],
    ['Changes and cancelling', prof.rules.changes],
    ['Taxes and surcharges', prof.awards.surcharges],
  ]
  const known = items.filter((i): i is [string, string] => Boolean(i[1]))
  if (!known.length) return <p className="pp-text">We have not been able to read this programme&apos;s rules on expiry, pooling and changes yet.</p>
  return (
    <dl className="pp-rules">
      {known.map(([k, v]) => (
        <div key={k} className="pp-rules__row">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Nights({ prof }: { prof: ProgrammeProfile }) {
  const n = prof.nights!
  return (
    <>
      {n.from ? (
        <p className="pp-bigfig"><span className="pm-fig"><span className="pm-fig__unit">From</span> <span className="pm-fig__n">{formatNumber(n.from)}</span> <span className="pm-fig__unit">points a night</span></span></p>
      ) : null}
      {n.value ? <p className="pp-bigfig"><span className="pm-fig"><span className="pm-fig__n">{n.value}</span></span></p> : null}
      <p className="pp-text">{n.text}</p>
      {n.tiers.length ? (
        <table className="ap-table pp-tiers">
          <caption className="sr-only">Points for a free night, by tier</caption>
          <thead><tr><th scope="col">Hotel tier</th><th scope="col" className="ap-num">Points a night</th></tr></thead>
          <tbody>
            {n.tiers.map((t) => (
              <tr key={t.label}><th scope="row" className="ap-to"><span className="ap-to__name">{t.label}</span></th><td className="ap-num" data-label="Points a night"><span className="ap-fixed">{formatNumber(t.points)}</span></td></tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {prof.awards.chart === 'unread' ? <p className="pp-unread">{CHART_UNREAD}</p> : null}
    </>
  )
}

export default async function ProgrammePage({ params }: Props) {
  const { slug } = await params
  const p = data.programme(slug)
  const prof = programmeProfile(slug)
  if (!p || !prof) notFound()
  const hotel = p.kind === 'hotel'
  const asOf = prof.asOf ? asOfText(prof.asOf) : null
  const { cards } = cardsReaching(data, slug)
  // Before paint: when the reader's saved wallet holds a card that reaches this
  // programme, the cards table (which moves those cards to the top after
  // hydration) stays hidden until then, so its rows never jump.
  const here = [...new Set(data.routesForProgramme(slug).flatMap((r) => r.cards))]
  const prepaint = `try{var w=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||'null'),h=${JSON.stringify(here)};if(w&&w.cards&&w.cards.some(function(c){return h.indexOf(c.card)>-1}))document.documentElement.dataset.heldHere=''}catch(e){}`
  const sections = [
    { id: 'pp-about', title: hotel ? 'The hotel group' : 'The airline' },
    ...(prof.india || prof.status ? [{ id: 'pp-india', title: hotel ? 'In India' : 'From India' }] : []),
    { id: 'pp-cost', title: hotel ? 'What a night costs' : 'What a ticket costs' },
    { id: 'pp-know', title: 'Good to know' },
    ...(prof.goodFor.length || prof.watchOut.length ? [{ id: 'pp-verdict', title: 'Good for' }] : []),
    { id: 'pp-cards', title: 'Cards' },
  ]
  return (
    <SiteShell current="/programs">
      <div className="pm-page pp">
        <header className="pp-head">
          <Emblem slug={slug} size={72} eager />
          <div className="pp-head__text">
            <p className="pm-muted pp-crumb"><Link href="/programs" className="pm-link">Programmes</Link> · {allianceLabel(p)}</p>
            <h1 className="pm-display pp-title">{p.name}</h1>
            <p className="pm-lead pp-intro">{prof.intro}</p>
          </div>
        </header>

        <nav aria-label="On this page" className="pp-toc">
          <ul className="pm-chips">
            {sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="pm-chip">{s.title}</a></li>)}
          </ul>
        </nav>

        <section aria-labelledby="pp-about-h" id="pp-about" className="pp-section">
          <h2 id="pp-about-h" className="pm-h2">{hotel ? 'The hotel group' : 'The airline'}</h2>
          <p className="pp-text">{prof.about}</p>
          <dl className="pp-facts">
            {prof.base.country ? <div><dt>Based in</dt><dd>{prof.base.country}</dd></div> : null}
            {prof.base.hubs.length ? <div><dt>{prof.base.hubs.length === 1 ? 'Hub' : 'Hubs'}</dt><dd>{prof.base.hubs.join(', ')}</dd></div> : null}
            {!hotel ? <div><dt>Alliance</dt><dd>{p.alliance ?? 'None'}</dd></div> : null}
          </dl>
        </section>

        {prof.india || prof.status ? (
          <section aria-labelledby="pp-india-h" id="pp-india" className="pp-section">
            <h2 id="pp-india-h" className="pm-h2">{hotel ? 'In India' : 'From India'}</h2>
            {prof.status ? (
              <div className="pm-notice pm-notice--warn pp-status"><p>As of {asOf}: {prof.status}</p></div>
            ) : null}
            {prof.india ? <p className="pp-text">{prof.india.text}</p> : null}
            {prof.india?.cities.length ? (
              <div className="pp-cities">
                <p className="pm-eyebrow">{hotel ? 'Cities' : 'Direct flights from'}{asOf ? `, as of ${asOf}` : ''}</p>
                <ul className="pp-cities__list">
                  {prof.india.cities.map((c) => <li key={c} className="pm-tag">{c}</li>)}
                </ul>
                {!hotel ? <p className="pp-small">Schedules change: check the airline before you plan a trip.</p> : null}
              </div>
            ) : null}
            {prof.partners ? (
              <>
                <h3 className="pm-h3 pp-h3">{hotel ? 'Partners' : 'Other airlines these miles book'}</h3>
                <p className="pp-text">{prof.partners}</p>
              </>
            ) : null}
          </section>
        ) : null}

        <section aria-labelledby="pp-cost-h" id="pp-cost" className="pp-section">
          <h2 id="pp-cost-h" className="pm-h2">{hotel ? 'What a night costs' : 'What a ticket costs'}</h2>
          {hotel ? <Nights prof={prof} /> : (
            <>
              {prof.awards.text ? <p className="pp-text">{prof.awards.text}</p> : null}
              {prof.awards.chart === 'unread' ? <p className="pp-unread">{CHART_UNREAD}</p> : null}
              {prof.awards.tables.length ? <AwardPrices programme={slug} tables={prof.awards.tables} /> : null}
            </>
          )}
        </section>

        <section aria-labelledby="pp-know-h" id="pp-know" className="pp-section">
          <h2 id="pp-know-h" className="pm-h2">Good to know</h2>
          <Rules prof={prof} />
        </section>

        {prof.goodFor.length || prof.watchOut.length ? (
          <section aria-labelledby="pp-verdict-h" id="pp-verdict" className="pp-section pp-verdict">
            <h2 id="pp-verdict-h" className="sr-only">Good for and watch out for</h2>
            {prof.goodFor.length ? (
              <div className="pp-list pp-list--good">
                <h3 className="pm-h3">Good for</h3>
                <ul>{prof.goodFor.map((g) => <li key={g}>{g}</li>)}</ul>
              </div>
            ) : null}
            {prof.watchOut.length ? (
              <div className="pp-list pp-list--watch">
                <h3 className="pm-h3">Watch out for</h3>
                <ul>{prof.watchOut.map((g) => <li key={g}>{g}</li>)}</ul>
              </div>
            ) : null}
          </section>
        ) : null}

        <section aria-labelledby="pp-cards-h" id="pp-cards" className="pp-section pp-cards">
          <h2 id="pp-cards-h" className="pm-h2">Cards that transfer here</h2>
          <p className="pp-text pp-cards__lead">
            {cards.length
              ? `Indian cards whose points move to ${p.shortName}, best rate first. Type the ${hotel ? 'points' : 'miles'} you need, or tap a price above, to see how many card points each card takes.`
              : `We could not confirm an Indian card that moves points to ${p.shortName}.`}
          </p>
          <script dangerouslySetInnerHTML={{ __html: prepaint }} />
          <ProgrammeCards programme={slug} />
        </section>
        {asOf ? <p className="pp-asof">Programme facts as of {asOf}.</p> : null}
      </div>
    </SiteShell>
  )
}
