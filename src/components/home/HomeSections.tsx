import Link from 'next/link'
import type { CSSProperties } from 'react'
import type { Guide } from '@/lib/guide/types'
import { formatDate, formatDateLong, formatNumber, unitWord } from '@/lib/guide/calc/format'
import { bankShortName } from '@/lib/guide/calc/read'
import { ALLIANCE_ACCENTS, bankAccent } from '@/lib/guide/accents'
import { data, EXAMPLE_POINTS, RATES_CHECKED } from '@/lib/guide/client-data'
import { CardObject } from '@/components/ui/CardObject'
import { StatusMark } from '@/components/ui/StatusMark'
import { Emblem } from './Emblem'
import { Countdown } from './Countdown'
import { cardWall, nextChange, programmeWall, routeCounts } from './home-model'
import { shortCardName } from './instrument-model'
import './sections.css'

function SectionHead({ id, eyebrow, title, action }: { id: string; eyebrow: string; title: string; action?: { href: string; label: string } }) {
  return (
    <div className="pm-hs__head">
      <div>
        <p className="pm-label text-accent">{eyebrow}</p>
        <h2 id={id} className="pm-hs__title">{title}</h2>
      </div>
      {action ? <Link href={action.href} className="pm-hlink">{action.label} <span aria-hidden>→</span></Link> : null}
    </div>
  )
}

/** What is changing: the next announced date, a countdown, who is affected and what one route loses. Renders nothing when nothing is announced. */
export function ChangingSoon() {
  const next = nextChange(data, RATES_CHECKED, EXAMPLE_POINTS)
  if (!next) return null
  return (
    <section className="pm-hs pm-hchange" aria-labelledby="home-change">
      <div className="pm-hchange__date">
        <p className="pm-label">Announced change</p>
        <p className="pm-hchange__day"><time dateTime={next.date}>{formatDateLong(next.date)}</time></p>
        <Countdown to={next.date} asOf={RATES_CHECKED} />
      </div>
      <div className="pm-hchange__body">
        <h2 id="home-change" className="pm-hs__title">
          Transfers from {next.cards.map((c) => c.name).join(' and ')} change on {formatDate(next.date)}.
        </h2>
        <ul className="pm-hchange__list">
          {next.examples.map((e) => (
            <li key={e.card.slug} className="pm-hchange__item">
              <CardObject card={e.card} size="sm" tilt={false} />
              <div>
                <p className="pm-hchange__who">{e.card.name} <span>· {formatNumber(e.routes)} {e.routes === 1 ? 'route changes' : 'routes change'}</span></p>
                <p className="pm-hchange__fig">
                  {formatNumber(EXAMPLE_POINTS)} {e.card.pointsName} to {e.programme.shortName}:{' '}
                  <strong className="pm-num">{formatNumber(e.before)}</strong> {unitWord(e.programme.kind, e.before)} today,{' '}
                  <strong className="pm-num">{formatNumber(e.after)}</strong> from {formatDate(next.date)}.
                </p>
              </div>
            </li>
          ))}
        </ul>
        <p className="pm-hchange__fine">{formatNumber(EXAMPLE_POINTS)} is an example balance. Switch the instrument above to {formatDate(next.date)} to see every route.</p>
        <Link href="/changes" className="pm-hlink">Every announced change <span aria-hidden>→</span></Link>
      </div>
    </section>
  )
}

/** Two ways in: by the card you hold, or by where you want to go. */
export function EntryWalls() {
  const cards = cardWall(data)
  const progs = programmeWall(data)
  return (
    <div className="pm-hwalls">
      <section className="pm-hs" aria-labelledby="home-cards">
        <SectionHead id="home-cards" eyebrow="Start from your card" title="Pick your card" action={{ href: '/cards', label: `All ${formatNumber(data.cards.length)} cards` }} />
        <div className="pm-hwall-cards">
          {cards.map((g) => (
            <section key={g.bank} className="pm-hwall-bank pm-accent" style={{ '--accent': bankAccent(g.bank) } as CSSProperties} aria-labelledby={`home-bank-${g.bank}`}>
              <h3 id={`home-bank-${g.bank}`} className="pm-hwall__group">{bankShortName(g.name)} <span>{formatNumber(g.total)}</span></h3>
              <ul>
                {g.cards.map(({ card, programmes }) => (
                  <li key={card.slug}>
                    <Link href={`/cards/${card.slug}`} className="pm-hwall-card pm-co-host">
                      <span className="pm-hwall-card__stage"><CardObject card={card} size="fill" tilt={false} /></span>
                      <span className="pm-hwall-card__name">{shortCardName(card.name, g.name)}</span>
                      <span className="pm-hwall-card__note">{programmes ? `${formatNumber(programmes)} ${programmes === 1 ? 'programme' : 'programmes'}` : 'No transfers'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <section className="pm-hs" aria-labelledby="home-progs">
        <SectionHead id="home-progs" eyebrow="Start from where you want to go" title="Pick where you want to go" action={{ href: '/programs', label: `All ${formatNumber(data.programmes.length)} programmes` }} />
        <div className="pm-hwall-progs">
          {progs.map((g) => (
            <section key={g.id} className="pm-hwall-alliance" style={{ '--acc': ALLIANCE_ACCENTS[g.id] } as CSSProperties} aria-labelledby={`home-al-${g.id.replace(/\W+/g, '')}`}>
              <h3 id={`home-al-${g.id.replace(/\W+/g, '')}`} className="pm-hwall__group">{g.title} <span>{formatNumber(g.items.length)}</span></h3>
              <ul>
                {g.items.map(({ programme, cards: n }) => (
                  <li key={programme.slug}>
                    <Link href={`/programs/${programme.slug}`} className="pm-hwall-prog">
                      <Emblem slug={programme.slug} size={40} />
                      <span className="pm-hwall-prog__name">{programme.shortName}</span>
                      <span className="pm-hwall-prog__note">{n ? `${formatNumber(n)} ${n === 1 ? 'card' : 'cards'}` : 'No cards yet'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </div>
  )
}

/** Three or four guides, each a small stage with the cards it ranks standing on it. */
export function GuideStages({ guides }: { guides: Guide[] }) {
  const shown = guides.slice(0, 4)
  if (shown.length === 0) return null
  return (
    <section className="pm-hs" aria-labelledby="home-guides">
      <SectionHead id="home-guides" eyebrow="Guides" title="Answers to the usual questions" action={{ href: '/guides', label: 'All guides' }} />
      <ul className="pm-hguides">
        {shown.map((g) => {
          const slugs = [...new Set(g.picks.map((p) => p.card.slug))].slice(0, 3)
          const cards = slugs.map((s) => data.card(s)).filter((c) => c !== undefined)
          const accent = bankAccent(cards[0]?.bank ?? '')
          return (
            <li key={g.slug}>
              <Link href={`/guides/${g.slug}`} className="pm-hguide pm-accent pm-co-host" style={{ '--accent': accent } as CSSProperties}>
                <span className="pm-hguide__stage" aria-hidden>
                  {cards.map((c, i) => (
                    <span key={c.slug} className="pm-hguide__card" style={{ '--k': i - (cards.length - 1) / 2, zIndex: i === Math.floor(cards.length / 2) ? 3 : 1 } as CSSProperties}>
                      <CardObject card={c} size="fill" tilt={false} />
                    </span>
                  ))}
                </span>
                <span className="pm-hguide__text">
                  <span className="pm-label pm-hguide__cat">{g.category}</span>
                  <span className="pm-hguide__title">{g.title}</span>
                  <span className="pm-hguide__meta">{formatNumber(g.picks.length)} {g.picks.length === 1 ? 'pick' : 'picks'} <span aria-hidden>→</span></span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** How we check, in one strip: the date, what the marks mean, and honest counts. */
export function HowWeCheckStrip() {
  const c = routeCounts(data)
  return (
    <section className="pm-hs pm-hcheck" aria-labelledby="home-check">
      <div>
        <p className="pm-label text-accent">How we check</p>
        <h2 id="home-check" className="pm-hcheck__title">Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time></h2>
        <p className="pm-hcheck__lead">
          {formatNumber(data.cards.length)} cards from {formatNumber(data.banks.length)} banks, {formatNumber(data.programmes.length)} programmes and {formatNumber(c.total)} card-to-programme routes. Every figure on this site is worked out from the bank&apos;s terms, caps included.
        </p>
      </div>
      <dl className="pm-hcheck__tiers">
        <div>
          <dt><span className="pm-hcheck__none">No mark</span></dt>
          <dd><strong className="pm-num">{formatNumber(c.confirmed)}</strong> routes confirmed on the bank&apos;s own pages.</dd>
        </div>
        <div>
          <dt><StatusMark tier="reported" compact={false} /></dt>
          <dd><strong className="pm-num">{formatNumber(c.reported)}</strong> not published by the bank; reported by independent trackers.</dd>
        </div>
        <div>
          <dt><StatusMark tier="unconfirmed" compact={false} /></dt>
          <dd><strong className="pm-num">{formatNumber(c.unconfirmed)}</strong> we could not confirm. They never show a number.</dd>
        </div>
      </dl>
      <Link href="/how-we-check" className="pm-hlink">How we check <span aria-hidden>→</span></Link>
    </section>
  )
}
