// Bank page sections: computed stats, alliance coverage, the bank's cards
// ranked by reach, the programmes reached and announced changes.

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { bankShortName, bankStats, formatDate, formatNumber, numberWord } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { bankAccent, programmeAccent } from '@/lib/guide/accents'
import { ProgrammeMark } from '../guide/art/emblems/ProgrammeMark'
import { CardObject } from '../ui/CardObject'
import { StatusMark } from '../ui/StatusMark'
import { TransitionLink } from '../ui/view-transitions'
import { DaysChip } from '../ui/ChangeDate'
import { FIT_GROUPS, FIT_TITLE, bankCardsByReach, bankProgrammes, fitGroupOf, indexEntry, type FitGroup } from './facts'

function groupAccent(g: FitGroup): string {
  return programmeAccent(g === 'Hotels' ? { kind: 'hotel', alliance: null } : { kind: 'airline', alliance: g === 'Unaligned' ? null : g })
}

export function BankStatTiles({ bank }: { bank: string }) {
  const s = bankStats(data, bank)
  const cards = data.cards.filter((c) => c.bank === bank)
  const currencies = [...new Set(cards.map((c) => c.pointsName))]
  const published = s.confirmed + s.reported
  const tiles = [
    { label: 'Cards we track', value: formatNumber(s.cards), note: s.cardsThatTransfer === s.cards ? 'every one moves points' : `${formatNumber(s.cardsThatTransfer)} move points to programmes` },
    { label: currencies.length === 1 ? 'Points currency' : 'Points currencies', value: formatNumber(currencies.length), note: currencies.join(', ') },
    { label: 'Programmes reached', value: <>{formatNumber(s.programmes)}<small> of {formatNumber(data.programmes.length)}</small></>, note: `${numberWord(s.airlines)} ${s.airlines === 1 ? 'airline' : 'airlines'} and ${numberWord(s.hotels)} hotel ${s.hotels === 1 ? 'group' : 'groups'}` },
    published ? { label: 'Published by the bank', value: <>{formatNumber(Math.round((s.confirmed / published) * 100))}<small>%</small></>, note: `${formatNumber(s.confirmed)} of ${formatNumber(published)} card-to-programme rates; the rest are reported` } : null,
    published ? { label: 'Capped routes', value: formatNumber(s.capped), note: `card-to-programme routes with a yearly or monthly cap, of ${formatNumber(s.routes)}` } : null,
    s.changes ? { label: 'Announced changes', value: formatNumber(s.changes), note: 'dated notices on its cards' } : null,
  ].filter((t): t is NonNullable<typeof t> => t !== null)
  return (
    <dl className="pmc-stats">
      {tiles.map((t) => (
        <div key={t.label} className="pmc-stat">
          <dt className="pm-label">{t.label}</dt>
          <dd className="pmc-stat__v">{t.value}</dd>
          <dd className="pmc-stat__n">{t.note}</dd>
        </div>
      ))}
    </dl>
  )
}

export function BankCoverage({ bank }: { bank: string }) {
  const progs = bankProgrammes(data, bank)
  return (
    <ul className="pmc-fit__bars">
      {FIT_GROUPS.map((g) => {
        const total = data.programmes.filter((p) => fitGroupOf(data, p.slug) === g).length
        const reached = progs.filter((p) => p.group === g).length
        return (
          <li key={g} className="pm-accent" style={{ '--accent': groupAccent(g) } as CSSProperties}>
            <div className="pmc-fit__head">
              <span className="pmc-fit__name">{FIT_TITLE[g]}</span>
              <span className="pmc-fit__count pm-num">{formatNumber(reached)}<small> of {formatNumber(total)}</small></span>
            </div>
            <span className="pmc-fit__track" aria-hidden><span style={{ '--v': total ? reached / total : 0 } as CSSProperties} /></span>
          </li>
        )
      })}
    </ul>
  )
}

/** The bank's cards as staged objects, most programmes first, each with why it ranks there. */
export function BankCards({ bank }: { bank: string }) {
  const ranked = bankCardsByReach(data, bank)
  return (
    <ol className="pmc-similar">
      {ranked.map((r, i) => {
        const c = data.card(r.slug)
        if (!c) return null
        const e = indexEntry(data, r.slug)
        return (
          <li key={r.slug} className="pmc-similar__item pm-accent" style={{ '--accent': bankAccent(bank) } as CSSProperties}>
            <TransitionLink href={`/cards/${c.slug}`} className="pmc-similar__stage pm-co-host" aria-label={c.name}>
              <span className="pmc-tag pmc-similar__grade">{r.programmes ? `No. ${formatNumber(i + 1)} by reach` : 'No transfers'}</span>
              <span className="pmc-similar__object"><CardObject card={c} size="fill" tilt={false} transitionName /></span>
            </TransitionLink>
            <div className="pmc-similar__text">
              <TransitionLink href={`/cards/${c.slug}`} className="pmc-similar__name">{c.name}</TransitionLink>
              <p className="pmc-similar__why">
                {r.programmes ? `${formatNumber(r.programmes)} ${r.programmes === 1 ? 'programme' : 'programmes'}` : `${c.pointsName} stay with the bank`}
                {e.best ? <>; best {e.best.ratio} to {e.best.programme} <StatusMark tier={e.best.tier} compact /></> : null}
                {c.availability === 'closed' ? '; reported closed to new applicants' : c.availability === 'invitation' ? '; by invitation' : ''}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function BankProgrammeWall({ bank }: { bank: string }) {
  const progs = bankProgrammes(data, bank)
  const total = data.cards.filter((c) => c.bank === bank).length
  return (
    <div className="pmc-progwall">
      {FIT_GROUPS.map((g) => {
        const list = progs.filter((p) => p.group === g)
        if (!list.length) return null
        return (
          <section key={g} className="pmc-progwall__group pm-accent" style={{ '--accent': groupAccent(g) } as CSSProperties} aria-label={FIT_TITLE[g]}>
            <h3>{FIT_TITLE[g]} <span>{formatNumber(list.length)}</span></h3>
            <ul>
              {list.map((p) => {
                const prog = data.programme(p.programme)
                return (
                  <li key={p.programme}>
                    <Link href={`/programs/${p.programme}`}>
                      <ProgrammeMark slug={p.programme} size={26} kind={prog?.kind} />
                      <span>{prog?.name}</span>
                      <small>{p.cards === total ? 'every card' : `${formatNumber(p.cards)} ${p.cards === 1 ? 'card' : 'cards'}`}</small>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

export function BankChanges({ bank }: { bank: string }) {
  const slugs = new Set(data.cards.filter((c) => c.bank === bank).map((c) => c.slug))
  const notices = data.data.notices.filter((n) => n.cards.some((c) => slugs.has(c))).sort((a, b) => a.effective.localeCompare(b.effective))
  if (!notices.length) return null
  return (
    <ul className="pmc-changes">
      {notices.map((n, i) => (
        <li key={i}>
          <div><time dateTime={n.effective}>{formatDate(n.effective)}</time><br /><DaysChip effective={n.effective} /></div>
          <div>
            <p>{n.cards.map((c, j) => <span key={c}>{j ? ', ' : ''}<Link href={`/cards/${c}`}>{data.card(c)?.name}</Link></span>)}: {n.text}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function bankName(slug: string): { name: string; short: string } | null {
  const b = data.bank(slug)
  return b ? { name: b.name, short: bankShortName(b.name) } : null
}
