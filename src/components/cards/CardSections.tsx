// Server-rendered sections of the card page: anatomy, alliance fit, similar
// reach, onward links and the generated FAQ. Numbers come from the engine.

import Link from 'next/link'
import type { CSSProperties } from 'react'
import {
  allowanceScope, allowanceText, allowancesForCard, capPills, cardFaq, faqJsonLd, formatNumber, maxDays, minimumPills, ratioText, timePill, bankShortName,
  type Pill, type Route,
} from '@/lib/guide/calc'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { bankAccent, programmeAccent } from '@/lib/guide/accents'
import { compareRoutes } from '@/lib/guide/views'
import type { Guide } from '@/lib/guide/types'
import { ProgrammeMark } from '../guide/art/emblems/ProgrammeMark'
import { CardObject } from '../ui/CardObject'
import { ExplainedLinkRow, Pills } from '../ui/editorial'
import { StatusMark } from '../ui/StatusMark'
import { TransitionLink } from '../ui/view-transitions'
import { FIT_TITLE, allianceFit, bankCardsByReach, cardCharacter, moreFaq, numberedRoutes, similarForPage, type FitGroup } from './facts'
import { InWalletMark } from '../ui/InWalletMark'

const MAX_WAIT_DAYS = 21
const MIN_SCALE = 5_000

function fitAccent(g: FitGroup): string {
  return programmeAccent(g === 'Hotels' ? { kind: 'hotel', alliance: null } : { kind: 'airline', alliance: g === 'Unaligned' ? null : g })
}

/** The card's anatomy in human units, beside its alliance fit. */
export function CardAnatomy({ card }: { card: string }) {
  const c = data.card(card)
  const routes = numberedRoutes(data, card)
  if (!c || !routes.length) return null

  const timed = routes.map((r) => ({ r, d: maxDays(r.time) })).filter((x): x is { r: Route; d: number } => x.d !== null).sort((a, b) => a.d - b.d)
  const median = timed[Math.floor((timed.length - 1) / 2)]
  const timeRow = !median ? null : {
    label: 'Transfer time',
    value: median ? 1 - Math.min(MAX_WAIT_DAYS, median.d) / MAX_WAIT_DAYS : null,
    pills: median ? [timePill(median.r.time)].filter((p): p is Pill => Boolean(p)) : [{ text: 'Not stated', tone: 'neutral' as const }],
    detail: timed.length ? (timed[0].r.time === timed[timed.length - 1].r.time ? timed[0].r.time ?? undefined : `${timed[0].r.time} for the quickest; ${timed[timed.length - 1].r.time?.toLowerCase()} for the slowest`) : 'No transfer time is stated for this card.',
  }

  const withMin = routes.filter((r) => r.min?.points != null).sort((a, b) => (a.min?.points ?? 0) - (b.min?.points ?? 0))
  const lo = withMin[0]
  const hi = withMin[withMin.length - 1]
  const minRow = !lo ? null : {
    label: 'Minimum',
    value: lo ? 1 - Math.min(MIN_SCALE, lo.min?.points ?? 0) / MIN_SCALE : null,
    pills: lo ? minimumPills(lo.min) : [{ text: 'Not stated', tone: 'neutral' as const }],
    detail: lo ? (lo.min?.points === hi.min?.points ? `${formatNumber(lo.min?.points ?? 0)} ${c.pointsName}` : `${formatNumber(lo.min?.points ?? 0)} to ${formatNumber(hi.min?.points ?? 0)} ${c.pointsName}`) : 'No minimum is stated for this card.',
  }

  const allowances = allowancesForCard(data, card).filter((a) => a.allowance.counts === 'card_points').sort((a, b) => a.allowance.amount - b.allowance.amount)
  const tight = allowances[0]
  const capRoute = tight ? routes.find((r) => tight.programmes.includes(r.programme)) : routes[0]
  const noMaxAnywhere = routes.every((r) => r.caps !== null && r.caps.length === 0)
  // Rows with nothing to say are left out (a thin card shows only what it has).
  const capRow = !tight && !noMaxAnywhere ? null : {
    label: 'Cap',
    value: tight ? Math.min(1, tight.allowance.amount / (EXAMPLE_POINTS * 2)) : routes.every((r) => r.caps !== null && r.caps.length === 0) ? 1 : null,
    pills: capRoute ? capPills(data, capRoute, card).filter((p) => !/^Shared/.test(p.text)) : [],
    detail: tight ? `Tightest: ${allowanceText(tight.allowance, c.pointsName)}` : routes.every((r) => r.caps !== null && r.caps.length === 0) ? 'The bank states no maximum on any route.' : 'No yearly or monthly cap is stated.',
  }

  const shared = allowances.filter((a) => a.allowance.shared && a.programmes.length >= 2).sort((a, b) => b.programmes.length - a.programmes.length)
  const sharedRow = routes.length < 2 ? null : shared.length ? {
    label: 'Shared allowance',
    value: shared[0].programmes.length / routes.length,
    pills: shared.map((a): Pill => ({ text: `Shared across ${formatNumber(a.programmes.length)} partners`, tone: 'caution' })),
    detail: shared.map((a) => `${allowanceText(a.allowance, c.pointsName)}: ${allowanceScope(a.allowance).replace(/^Shared by /, 'shared by ')}`).join('. '),
  } : {
    label: 'Shared allowance',
    value: 0,
    pills: [{ text: 'Each partner on its own', tone: 'good' as const }],
    detail: 'Sending to one partner leaves the others untouched.',
  }

  const fit = allianceFit(data, card)
  return (
    <div className="pmc-anatomy">
      <section className="pmc-anatomy__panel" aria-labelledby="anatomy-h">
        <p className="pm-label" id="anatomy-h">Anatomy</p>
        <p className="pmc-anatomy__sentence">{cardCharacter(data, card)}</p>
        <dl className="pmc-anatomy__rows">
          {[timeRow, minRow, capRow, sharedRow].filter((r): r is NonNullable<typeof r> => r !== null).map((r) => (
            <div key={r.label} className="pmc-anatomy__row">
              <dt>{r.label}</dt>
              <dd>
                {r.value !== null ? <span className="pmc-meter" aria-hidden><span style={{ '--v': Math.max(0.04, Math.min(1, r.value)) } as CSSProperties} /></span> : null}
                <Pills pills={r.pills} />
                {r.detail ? <span className="pmc-anatomy__detail">{r.detail}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="pmc-fit" aria-labelledby="fit-h">
        <p className="pm-label" id="fit-h">Alliance fit</p>
        <p className="pmc-fit__intro">Programmes this card reaches, of those we track in each group.</p>
        <ul className="pmc-fit__bars">
          {fit.map((f) => (
            <li key={f.group} className="pm-accent" style={{ '--accent': fitAccent(f.group) } as CSSProperties}>
              <div className="pmc-fit__head">
                <span className="pmc-fit__name">{FIT_TITLE[f.group]}</span>
                <span className="pmc-fit__count pm-num">{formatNumber(f.reached)}<small> of {formatNumber(f.total)}</small></span>
              </div>
              <span className="pmc-fit__track" aria-hidden><span style={{ '--v': f.total ? f.reached / f.total : 0 } as CSSProperties} /></span>
              <span className="pmc-fit__best">{f.best ? <>Best {ratioText(f.best)} <StatusMark tier={f.bestTier} compact /></> : 'Not reached'}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/** Other cards ranked by how much of this card's reach they share, as staged objects. */
export function SimilarReach({ card }: { card: string }) {
  const { shown: list, identicalSiblings } = similarForPage(data, card, 6)
  const c = data.card(card)
  if (!c || (!list.length && !identicalSiblings.length)) return null
  const name = (p: string) => data.programme(p)?.shortName || data.programme(p)?.name || p
  const bank = bankShortName(data.bank(c.bank)?.name ?? c.bank)
  return (
    <>
    <ul className="pmc-similar">
      {list.map((o) => {
        const other = data.card(o.other)
        if (!other) return null
        const mine = new Set(numberedRoutes(data, card).map((r) => r.programme)).size
        const reason = o.better.length
          ? `Better rate to ${o.better.slice(0, 2).map(name).join(' and ')}`
          : o.adds.length ? `Also reaches ${o.adds.slice(0, 2).map(name).join(' and ')}${o.adds.length > 2 ? ` and ${formatNumber(o.adds.length - 2)} more` : ''}` : 'The same programmes, no better rate'
        return (
          <li key={o.other} className="pmc-similar__item pm-accent" style={{ '--accent': bankAccent(other.bank) } as CSSProperties}>
            <TransitionLink href={`/cards/${other.slug}`} className="pmc-similar__stage pm-co-host">
              <span className="pmc-tag pmc-similar__grade">{o.grade}</span>
              <span className="pmc-similar__object"><CardObject card={other} size="fill" tilt={false} /></span>
              <InWalletMark card={other.slug} className="pmc-similar__mine" />
            </TransitionLink>
            <div className="pmc-similar__text">
              <TransitionLink href={`/cards/${other.slug}`} className="pmc-similar__name">{other.shortName}</TransitionLink>
              <p className="pmc-similar__why">Reaches {formatNumber(o.shared.length)} of this card&apos;s {formatNumber(mine)}. {reason}.</p>
              <Link href={`/compare?cards=${card},${other.slug}`} className="pmc-similar__compare">Compare the two <span aria-hidden>→</span></Link>
            </div>
          </li>
        )
      })}
    </ul>
    {identicalSiblings.length ? (
      <p className="pmc-similar__same">
        <span className="pm-label">Identical reach</span>{' '}
        {identicalSiblings.length === 1 ? 'Another' : formatNumber(identicalSiblings.length)} {bank} {identicalSiblings.length === 1 ? 'card reaches' : 'cards reach'} the same programmes, at no better rate:{' '}
        {identicalSiblings.map((s, i) => (
          <span key={s}>{i > 0 ? (i === identicalSiblings.length - 1 ? ' and ' : ', ') : ''}<Link href={`/cards/${s}`} className="pmc-inline-link">{data.card(s)?.shortName ?? s}</Link></span>
        ))}
        .
      </p>
    ) : null}
    </>
  )
}

/** Onward links that say why each one is here. */
export function CardOnward({ card, guides }: { card: string; guides: Guide[] }) {
  const c = data.card(card)
  const b = c ? data.bank(c.bank) : null
  if (!c || !b) return null
  const routes = numberedRoutes(data, card).sort((a, b) => Number(a.kind === 'hotel') - Number(b.kind === 'hotel') || compareRoutes(data, 'today')(a, b))
  const confirmedFirst = [...routes.filter((r) => r.tier === 'confirmed'), ...routes.filter((r) => r.tier !== 'confirmed')].slice(0, 3)
  const bankCards = data.cards.filter((x) => x.bank === c.bank).length
  const links = [
    {
      href: `/banks/${b.slug}`,
      label: b.name,
      reason: `All ${formatNumber(bankCards)} of its cards we track, and how transfers work there`,
      media: <span className="pmc-bankdot pm-accent" style={{ '--accent': bankAccent(b.slug) } as CSSProperties} aria-hidden />,
    },
    ...confirmedFirst.map((r) => ({
      href: `/programs/${r.programme}`,
      label: data.programme(r.programme)?.name ?? r.programme,
      reason: r.ratio ? `${ratioText(r.ratio)} from this card${r.tier === 'reported' ? ' (reported)' : ''}; see every card that reaches it` : 'See every card that reaches it',
      media: <ProgrammeMark slug={r.programme} size={30} kind={r.kind} />,
    })),
    ...guides.slice(0, 4).map((g) => ({ href: `/guides/${g.slug}`, label: g.title, reason: `A guide that picks ${c.name}`, media: <span className="pmc-guidedot" aria-hidden>§</span> })),
  ]
  return <ExplainedLinkRow title="Onward" links={links} />
}

/** FAQs answered from the data, with FAQPage structured data. */
export function CardFaq({ card }: { card: string }) {
  const faqs = [...cardFaq(data, card, EXAMPLE_POINTS), ...moreFaq(data, card)]
  if (!faqs.length) return null
  return (
    <div className="pmc-faq">
      {faqs.map((f) => (
        <details key={f.question} className="pmc-faq__item">
          <summary>{f.question}<span aria-hidden className="pmc-faq__chev">+</span></summary>
          <p>{f.answer}</p>
        </details>
      ))}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faqs)).replace(/</g, '\\u003c') }} />
    </div>
  )
}

/** For a card with no transfers: the bank's cards that do, ranked by reach. */
export function BankAlternatives({ card }: { card: string }) {
  const c = data.card(card)
  if (!c) return null
  const others = bankCardsByReach(data, c.bank).filter((x) => x.slug !== card && x.programmes > 0).slice(0, 4)
  if (!others.length) return null
  return (
    <ul className="pmc-similar">
      {others.map((o) => {
        const other = data.card(o.slug)
        if (!other) return null
        return (
          <li key={o.slug} className="pmc-similar__item pm-accent" style={{ '--accent': bankAccent(other.bank) } as CSSProperties}>
            <TransitionLink href={`/cards/${other.slug}`} className="pmc-similar__stage pm-co-host">
              <span className="pmc-similar__object"><CardObject card={other} size="fill" tilt={false} /></span>
              <InWalletMark card={other.slug} className="pmc-similar__mine" />
            </TransitionLink>
            <div className="pmc-similar__text">
              <TransitionLink href={`/cards/${other.slug}`} className="pmc-similar__name">{other.name}</TransitionLink>
              <p className="pmc-similar__why">Reaches {formatNumber(o.programmes)} {o.programmes === 1 ? 'programme' : 'programmes'}.</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
