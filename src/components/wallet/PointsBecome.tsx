'use client'

import Link from 'next/link'
import { useState, type CSSProperties } from 'react'
import type { ProgrammeReach, When } from '@/lib/guide/calc'
import { formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { bankAccent, programmeAccent, type AccentGroup } from '@/lib/guide/accents'
import { CardObject } from '@/components/ui/CardObject'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { LiveRegion } from '@/components/ui/live-region'
import { StatusMark } from '@/components/ui/StatusMark'
import { WhenSwitch } from '@/components/ui/WhenSwitch'
import { ProgrammeMark } from '@/components/guide/art/emblems/ProgrammeMark'
import { IconChevronDown } from '@/components/guide/art/icons/Icon'
import { capNote, groupReach, rankReach, REACH_GROUPS } from './model'
import { GROUP_LABEL } from './ReadBand'

const BEST_COUNT = 6
type Filter = 'best' | AccentGroup

function ReachRow({ r, hasBalances, when, rank }: { r: ProgrammeReach; hasBalances: boolean; when: When; rank: number | null }) {
  const p = r.programme
  const best = r.best
  const bestCard = best ? data.card(best.card) : null
  const unit = unitWord(p.kind, r.miles ?? 2)
  const total = r.contributions.reduce((s, c) => s + c.miles, 0)
  const sending = r.contributions.filter((c) => c.miles > 0)
  const quiet = r.routes.filter((x) => x.status !== 'ok')
  return (
    <li className="wl-row pm-accent" style={{ '--accent': programmeAccent(p) } as CSSProperties}>
      <div className="wl-row__main">
        <span className="wl-row__mark">
          {rank !== null ? <span className="wl-row__rank pm-num" aria-hidden>{formatNumber(rank)}</span> : null}
          <ProgrammeMark slug={p.slug} kind={p.kind} size={44} tone="night" />
        </span>
        <div className="min-w-0">
          <p className="wl-row__name"><Link href={`/programs/${p.slug}`}>{p.name}</Link></p>
          <p className="wl-row__via">
            {best && bestCard ? <>Best via {bestCard.shortName} at <span className="pm-num">{ratioText(best.ratio!)}</span></> : 'No confirmed or reported rate'}
            {' '}<StatusMark tier={r.tier} compact />
            {best?.changed && when !== 'today' ? <span className="wl-pill">New rate from {formatDate(when)}</span> : null}
          </p>
        </div>
        <div className="wl-row__figure">
          {hasBalances ? (
            <>
              <NumberRoll value={r.miles ?? 0} minChars={8} align="end" srSuffix={unit} className="wl-row__num" />
              <span className="wl-row__unit">{unit}</span>
            </>
          ) : best ? (
            <>
              <span className="wl-row__num pm-num">{ratioText(best.ratio!)}</span>
              <span className="wl-row__unit">points to {unitWord(p.kind)}</span>
            </>
          ) : null}
        </div>
      </div>
      {hasBalances && total > 0 ? (
        <div className="wl-alloc" aria-hidden>
          {sending.map((c) => (
            <span key={c.card} className="wl-alloc__seg" style={{ '--accent': bankAccent(data.card(c.card)?.bank ?? ''), flexGrow: c.miles } as CSSProperties} />
          ))}
        </div>
      ) : null}
      {(hasBalances && r.contributions.length > 0) || quiet.length > 0 || r.routes.length > 1 ? (
        <details className="wl-explain">
          <summary><span>{hasBalances ? 'Which card sends what' : 'Every card that reaches it'}</span><IconChevronDown size={16} /></summary>
          <ul>
            {hasBalances
              ? r.contributions.map((c) => {
                  const card = data.card(c.card)
                  if (!card) return null
                  const cap = capNote(data, c)
                  const minimum = c.result.limits.find((l) => l.kind === 'minimum')
                  return (
                    <li key={c.card} className="wl-explain__line">
                      <CardObject card={card} size="xs" tilt={false} shadow={false} />
                      <div className="min-w-0">
                        <p>
                          <strong className="font-semibold">{card.shortName}</strong> sends <span className="pm-num">{formatNumber(c.points)}</span> {card.pointsName}
                          {' '}→ <span className="pm-num">{formatNumber(c.miles)}</span> {unitWord(p.kind, c.miles)}
                          {c.result.ratio ? <span className="text-fg-muted"> at {ratioText(c.result.ratio)}</span> : null}
                        </p>
                        {cap ? <p className="wl-explain__note">Capped at {cap.text}. {cap.scope}.</p> : null}
                        {minimum && c.points === 0 ? <p className="wl-explain__note">Below the smallest transfer the bank allows.</p> : null}
                        {c.result.transactions > 1 ? <p className="wl-explain__note">Takes {formatNumber(c.result.transactions)} transfers.</p> : null}
                      </div>
                    </li>
                  )
                })
              : r.routes.filter((x) => x.status === 'ok').map((x) => {
                  const card = data.card(x.card)
                  return card ? (
                    <li key={x.card} className="wl-explain__line">
                      <CardObject card={card} size="xs" tilt={false} shadow={false} />
                      <p><strong className="font-semibold">{card.shortName}</strong> at <span className="pm-num">{ratioText(x.ratio!)}</span> <StatusMark tier={x.tier} compact /></p>
                    </li>
                  ) : null
                })}
            {quiet.map((x) => (
              <li key={`q-${x.card}`} className="wl-explain__line">
                <span className="wl-explain__blank" aria-hidden />
                <p className="text-fg-soft"><strong className="font-semibold text-fg">{data.card(x.card)?.shortName}</strong>: <StatusMark tier="unconfirmed" compact /> {x.status === 'unclear' ? 'The announced change does not say whether this partner stays; no number after it.' : 'We could not confirm this route, so it gives no number.'}</p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  )
}

/**
 * What the wallet's points become in each programme, within every cap, as if
 * all of them went to that one programme. Best first; the rest by alliance
 * (and hotels) behind a filter, so 36 programmes never become a wall.
 */
export function PointsBecome({ reach, hasBalances, dates, when, onWhen, balanceNote, onEnterBalances }: {
  reach: ProgrammeReach[]
  hasBalances: boolean
  dates: string[]
  when: When
  onWhen: (w: When) => void
  /** "Example balances: 1,00,000 on each card", or null for the reader's own. */
  balanceNote: string | null
  /** Shown without balances: jump to the balance fields. */
  onEnterBalances?: () => void
}) {
  const [filter, setFilter] = useState<Filter>('best')
  const [all, setAll] = useState(false)
  const ranked = rankReach(reach).filter((r) => r.best)
  const groups = groupReach(data, reach)
  const group = filter === 'best' ? null : groups.find((g) => g.group === filter)
  const rows = group ? group.reached : all ? ranked : ranked.slice(0, BEST_COUNT)
  const top = ranked[0]
  const live = top && hasBalances ? `${when === 'today' ? 'Today' : `From ${formatDate(when)}`}: up to ${formatNumber(top.miles ?? 0)} ${unitWord(top.programme.kind, top.miles ?? 0)} in ${top.programme.name}.` : ''

  return (
    <div>
      <div className="wl-become__head">
        <div className="max-w-[40rem]">
          <p className="pm-eyebrow">Within every cap</p>
          <h2 id="become-h" className="mt-3 font-display text-g-h1 font-light text-fg">What {hasBalances ? 'the points' : 'the cards'} become</h2>
          <p className="mt-4 text-g-body text-fg-soft">
            {hasBalances
              ? 'For each programme, the miles or points that arrive if every point went there: cards send best rate first, each within its own caps and the allowances it shares.'
              : 'Every programme these cards reach, best rate first. Add a balance to any card to see the miles that arrive, within every cap.'}
            {balanceNote ? <span className="mt-2 block text-[0.875rem] text-fg-muted">{balanceNote}</span> : null}
          </p>
          {!hasBalances && onEnterBalances ? <button type="button" className="pm-btn pm-btn--ghost mt-5" onClick={onEnterBalances}>Enter balances</button> : null}
        </div>
        {dates.length ? (
          <div className="wl-become__when">
            <p className="pm-label mb-2">Rates</p>
            <WhenSwitch dates={dates} value={when} onChange={onWhen} label="Rates today or after an announced change" />
          </div>
        ) : null}
      </div>
      <LiveRegion text={live} />

      <div className="wl-filter" role="group" aria-label="Show programmes">
        <button type="button" className="pm-chip" aria-pressed={filter === 'best'} onClick={() => setFilter('best')}>{filter === 'best' ? <span aria-hidden className="pm-chip__tick">✓</span> : null}<span>Best first</span><span className="pm-chip__count">{formatNumber(ranked.length)}</span></button>
        {groups.map((g) => (
          <button key={g.group} type="button" className="pm-chip" aria-pressed={filter === g.group} onClick={() => setFilter(g.group)} data-empty={g.reached.length === 0 ? '' : undefined}>
            {filter === g.group ? <span aria-hidden className="pm-chip__tick">✓</span> : null}
            <span>{GROUP_LABEL[g.group]}</span>
            <span className="pm-chip__count">{formatNumber(g.reached.length)}/{formatNumber(g.total)}</span>
          </button>
        ))}
      </div>

      {rows.length ? (
        <ol className="wl-rows">
          {rows.map((r, i) => <ReachRow key={r.programme.slug} r={r} hasBalances={hasBalances} when={when} rank={filter === 'best' ? i + 1 : null} />)}
        </ol>
      ) : (
        <p className="mt-8 text-g-body text-fg-soft">Nothing in this wallet reaches {group ? GROUP_LABEL[group.group] : 'a programme'} with a number yet.</p>
      )}

      {filter === 'best' && ranked.length > BEST_COUNT ? (
        <button type="button" className="pm-btn pm-btn--ghost mt-6" aria-expanded={all} onClick={() => setAll((a) => !a)}>
          {all ? `Show the best ${formatNumber(BEST_COUNT)}` : `Show all ${formatNumber(ranked.length)} in reach`}
        </button>
      ) : null}

      {group && (group.unconfirmed.length || group.missing.length) ? (
        <div className="wl-out">
          {group.unconfirmed.length ? (
            <p><span className="pm-label">Route not confirmed</span> {group.unconfirmed.map((r, i) => <span key={r.programme.slug}>{i ? ', ' : ''}<Link href={`/programs/${r.programme.slug}`}>{r.programme.name}</Link></span>)}</p>
          ) : null}
          {group.missing.length ? (
            <p><span className="pm-label">Out of reach</span> {group.missing.map((p, i) => <span key={p.slug}>{i ? ', ' : ''}<Link href={`/programs/${p.slug}`}>{p.name}</Link></span>)}</p>
          ) : null}
        </div>
      ) : null}
      {filter === 'best' ? (
        <p className="mt-6 text-[0.875rem] text-fg-muted">{formatNumber(ranked.length)} of {formatNumber(data.programmes.length)} programmes in reach. Pick an alliance above to see the rest, and what is out of reach.</p>
      ) : null}
      <span hidden>{REACH_GROUPS.length}</span>
    </div>
  )
}
