import Link from 'next/link'
import { bankShortName, walletReach } from '@/lib/guide/calc'
import { formatDate, formatNumber, numberWord, ratioText, todayISO, unitWord } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { allianceLabel, rankReach } from '@/lib/guide/words'
import { pageMetadata } from '@/lib/seo/meta'
import { SiteShell } from '@/components/shell/SiteShell'
import { CardPic } from '@/components/ui/CardPic'
import { Emblem } from '@/components/ui/Emblem'
import { HomeHero } from '@/components/home/HomeHero'
import { NEWS } from '@/components/news/data'
import { buildFeed, latestItems } from '@/components/news/model'
import '@/components/home/home.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'PointsMax: see how far your card points can take you',
    description: 'Your Indian credit card points can pay for flights and hotel stays. See what they become in airline miles and hotel points, within each bank’s limits, and decide where to send them. Free, no account.',
    path: '/',
  })
}

/** The worked example: a real card and a round balance, labelled as an example, computed by the engine. */
const EXAMPLE_CARD = 'hdfc-infinia'
const EXAMPLE_PROGRAMMES = ['singapore-krisflyer', 'air-india-maharaja-club', 'qatar-privilege-club', 'all-accor']
const STEP_CARDS = ['axis-atlas', 'hdfc-infinia', 'amex-india-platinum-travel']
const STEP_PROGRAMMES = ['singapore-krisflyer', 'british-airways-club', 'air-india-maharaja-club', 'marriott-bonvoy']

function Example() {
  const card = data.card(EXAMPLE_CARD)!
  const ranked = rankReach(walletReach(data, [{ card: card.slug, balance: EXAMPLE_POINTS }])).filter((r) => r.best && (r.miles ?? 0) > 0)
  // Programmes a traveller from India knows, where the card reaches them; else the biggest figures.
  const known = ranked.filter((r) => EXAMPLE_PROGRAMMES.includes(r.programme.slug))
  const rows = known.length >= 3 ? known : ranked.slice(0, 4)
  const all = walletReach(data, [{ card: card.slug }]).filter((r) => r.best).length
  return (
    <section id="example" aria-labelledby="hm-ex-h" className="hm-section hm-ex">
      <div className="hm-ex__frame">
        <div className="hm-ex__head">
          <span className="pm-tag hm-ex__tag">Example</span>
          <h2 id="hm-ex-h" className="hm-ex__title">{formatNumber(EXAMPLE_POINTS)} {card.pointsName} on {card.shortName}</h2>
          <p className="hm-ex__sub">Not your cards: a worked example. Here is what those points become in {numberWord(rows.length)} of the {formatNumber(all)} airline and hotel programmes this card reaches.</p>
        </div>
        <div className="hm-ex__card" aria-hidden><CardPic card={card} /></div>
        <ol className="hm-ex__rows">
          {rows.map((r) => (
            <li key={r.programme.slug} className="hm-ex__row">
              <Emblem slug={r.programme.slug} size={32} />
              <span className="hm-ex__name">
                <span className="hm-ex__prog">{r.programme.name}</span>
                <span className="hm-ex__meta">{allianceLabel(r.programme)} · at <span className="pm-num">{ratioText(r.best!.ratio!)}</span></span>
              </span>
              <span className="hm-ex__fig"><span className="pm-num">{formatNumber(r.miles ?? 0)}</span> <span className="hm-ex__unit">{unitWord(r.programme.kind, r.miles ?? 0)}</span></span>
            </li>
          ))}
        </ol>
        <p className="hm-ex__note">Each figure is what all {formatNumber(EXAMPLE_POINTS)} points become if sent to that one programme, at HDFC’s rate and within its limits.</p>
        <Link href="/wallet" className="pm-btn hm-ex__go">Try it with your own cards</Link>
      </div>
    </section>
  )
}

/**
 * The home page: what PointsMax is, how it works, and the ways in. Nothing on
 * it is the visitor's own data except the start panel, which shows a saved
 * wallet's summary to a returning visitor (HomeStart).
 *
 * The top block (HomeHero) is self-contained so it can be replaced by the trip
 * finder later without touching the sections under it.
 */
export default function HomePage() {
  const programmes = data.programmes.length
  const bankNames = data.banks.map((b) => bankShortName(b.name))
  const banks = `${bankNames.slice(0, -1).join(', ')} and ${bankNames.at(-1)}`
  const latest = latestItems(buildFeed(data, NEWS), todayISO(), 3)
  const ways = [
    { href: '/wallet', title: 'Start your wallet', line: 'Put the cards you hold on the shelf, add their points, and see the flights and stays they can go towards.', main: true },
    { href: '/money', title: 'See where your money goes', line: 'Connect Gmail or choose your bank statements: what came in, what went out, what you kept. It all stays in this browser.' },
    { href: '/map', title: 'Keep your travel map', line: 'Mark where you have been and where you want to go, from your home city. It stays in this browser.' },
    { href: '/cards', title: 'Find or rate a card', line: 'Which card earns the most for travel: our rating, what it earns, its fees and where its points go.' },
    { href: '/programs', title: 'Explore airline and hotel programmes', line: `The ${formatNumber(programmes)} airlines and hotel groups your points can reach: where each flies from India and what a ticket costs.` },
    { href: '/compare', title: 'Compare two cards', line: 'Face to face at your monthly spend, with a verdict.' },
    { href: '/news', title: 'What’s new', line: 'Announced changes to rates, limits and fees, and other card news.' },
  ]
  return (
    <SiteShell current="/">
      <div className="pm-page hm">
        <HomeHero />

        <section aria-labelledby="hm-how-h" className="hm-section">
          <h2 id="hm-how-h" className="pm-h2">How it works</h2>
          <ol className="hm-steps">
            <li className="hm-step">
              <span className="hm-step__pic" aria-hidden>
                <span className="hm-fan" data-n="3">{STEP_CARDS.map((s) => <CardPic key={s} card={data.card(s)!} />)}</span>
              </span>
              <span className="hm-step__n" aria-hidden>1</span>
              <h3 className="hm-step__title">Add the cards you hold</h3>
              <p className="hm-step__line">And the points on each: cards from {banks}.</p>
            </li>
            <li className="hm-step">
              <span className="hm-step__pic" aria-hidden>
                <span className="hm-marks">{STEP_PROGRAMMES.map((s) => <Emblem key={s} slug={s} size={44} />)}</span>
              </span>
              <span className="hm-step__n" aria-hidden>2</span>
              <h3 className="hm-step__title">See what your points become</h3>
              <p className="hm-step__line">Miles and hotel points in {formatNumber(programmes)} programmes, within each bank’s limits.</p>
            </li>
            <li className="hm-step">
              <span className="hm-step__pic" aria-hidden>
                <span className="hm-route">
                  <CardPic card={data.card('axis-atlas')!} />
                  <span className="hm-route__line" />
                  <Emblem slug="singapore-krisflyer" size={44} />
                </span>
              </span>
              <span className="hm-step__n" aria-hidden>3</span>
              <h3 className="hm-step__title">Send them towards your trip</h3>
              <p className="hm-step__line">Compare the rate, the limit and the transfer time before you move a point.</p>
            </li>
          </ol>
        </section>

        <nav aria-labelledby="hm-ways-h" className="hm-section">
          <h2 id="hm-ways-h" className="pm-h2">Where to start</h2>
          <ul className="hm-ways">
            {ways.map((w) => (
              <li key={w.href}>
                <Link href={w.href} className="hm-way" data-main={w.main ? '' : undefined}>
                  <span className="hm-way__title">{w.title}</span>
                  <span className="hm-way__line">{w.line}</span>
                  <span className="hm-way__go" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <Example />

        {latest.length ? (
          <section aria-labelledby="hm-news-h" className="hm-section">
            <div className="hm-news__head">
              <h2 id="hm-news-h" className="pm-h2">What’s new</h2>
              <Link href="/news" className="pm-link hm-news__all">All news</Link>
            </div>
            <ul className="hm-news">
              {latest.map((n) => (
                <li key={n.id}>
                  <Link href={`/news#${n.id}`} className="hm-news__item">
                    <time dateTime={n.date} className="hm-news__date">{formatDate(n.date)}</time>
                    <span className="hm-news__title">{n.headline}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </SiteShell>
  )
}
