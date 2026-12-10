'use client'

import Link from 'next/link'
import { useId, useMemo, useState, type CSSProperties } from 'react'
import {
  allocate, describeRatio, formatDate, formatNumber, minimumPills, ratioText, termsAt, transfer, unitWord,
  type Route, type TransferResult, type When,
} from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { bankAccent, programmeAccent } from '@/lib/guide/accents'
import { ProgrammeMark } from '../guide/art/emblems/ProgrammeMark'
import { BoardingPass, PassField } from '../ui/BoardingPass'
import { CapMeter, type MeterSegment } from '../ui/CapMeter'
import { NumberRoll } from '../ui/NumberRoll'
import { Pills } from '../ui/editorial'
import { StatusMark, UnconfirmedNote } from '../ui/StatusMark'
import '../ui/charts.css'
import { useCardPage } from './CardPageState'
import { limitText, routeAllowanceLines, routeSections, sectionAllowance, unconfirmedRoutes, type RouteSection } from './facts'
import { ArrivalText } from '../ui/terms'

const MAX_SPLIT = 3

function progName(slug: string): string {
  return data.programme(slug)?.name ?? slug
}
function progShort(slug: string): string {
  const p = data.programme(slug)
  return p?.shortName || p?.name || slug
}

/** The exact minimum, in words beside its pill. */
function minimumText(route: Route, pointsName: string): string | null {
  const m = route.min
  if (!m) return null
  const parts: string[] = []
  if (m.points !== null) parts.push(`${formatNumber(m.points)} ${pointsName}${m.uncertain ? ' (reports differ; the higher figure)' : ''}`)
  if (m.multipleOf && m.multipleOf > 1) parts.push(`in multiples of ${formatNumber(m.multipleOf)}`)
  if (m.programmeUnits !== null) parts.push(`at least ${formatNumber(m.programmeUnits)} ${unitWord(route.kind)} arriving`)
  return parts.length ? parts.join(', ') : null
}

/** One route: a compact physical row that opens into its boarding pass. */
function RouteRow({ route, result, when, pointsName, cardName, split, sharedChange, open, onToggle, col }: {
  sharedChange?: boolean
  /** One pass open per list; an open row spans both columns so its pass never leaves a blank column beside it. */
  open: boolean
  onToggle: () => void
  /** The column the row sits in when closed (0 left, 1 right): its title line stays there when it opens. */
  col: 0 | 1
  route: Route
  result: TransferResult
  when: When
  pointsName: string
  cardName: string
  split?: { on: boolean; checked: boolean; disabled: boolean; toggle: () => void }
}) {
  const id = useId()
  const p = data.programme(route.programme)
  const terms = termsAt(data, route, when)
  const ok = result.status === 'ok'
  const capped = result.limits.some((l) => l.kind === 'allowance')
  const below = result.limits.some((l) => l.kind === 'minimum')
  const after = route.change && when === 'today' ? transfer(data, result.card, route.programme, result.asked, route.change.effective) : null
  const unit = unitWord(route.kind, result.miles)
  const accent = p ? programmeAccent(p) : undefined
  const mins = minimumPills(route.min)
  const minText = minimumText(route, pointsName)
  return (
    <li className="pmc-row pm-accent" data-open={open ? 'true' : 'false'} data-col={col} style={accent ? ({ '--accent': accent } as CSSProperties) : undefined}>
      <div className="pmc-row__line">
        {split?.on ? (
          <label className="pmc-row__pick">
            <input type="checkbox" checked={split.checked} disabled={split.disabled && !split.checked} onChange={split.toggle} />
            <span className="pm-sr">Include {p?.name} in the split</span>
          </label>
        ) : null}
        <button type="button" className="pmc-row__btn" aria-expanded={open} aria-controls={`${id}-pass`} onClick={onToggle}>
          <span className="pmc-row__mark"><ProgrammeMark slug={route.programme} size={30} kind={route.kind} /></span>
          <span className="pmc-row__name">
            <span className="pmc-row__title">{p?.name ?? route.programme}</span>
            <span className="pmc-row__sub">
              {terms.ratio ? <span className="pmc-row__rate">{ratioText(terms.ratio)}</span> : null}
              {p ? <span>{p.kind === 'hotel' ? 'Hotels' : p.alliance ?? 'Unaligned'}</span> : null}
              <StatusMark tier={route.tier} compact />
              {route.tier === 'reported' ? <span aria-hidden className="pmc-row__quiet">Reported</span> : null}
              {route.change && when === 'today' && !sharedChange ? <span className="pmc-tag">Changes {formatDate(route.change.effective)}</span> : null}
              {result.changed && ok ? <span className="pmc-tag" data-tone="new">New rate</span> : null}
            </span>
          </span>
          <span className="pmc-row__miles">
            {ok ? (
              <>
                <NumberRoll value={result.miles} minChars={8} align="end" srSuffix={`${unit} arrive`} className="pmc-row__num" />
                <span className="pmc-row__unit">{below ? 'below minimum' : capped ? `${unit}, capped` : unit}</span>
              </>
            ) : (
              <span className="pmc-row__none">No figure from {formatDate(when)}</span>
            )}
          </span>
          <span aria-hidden className="pmc-row__chev">⌄</span>
        </button>
      </div>
      <div id={`${id}-pass`} className="pmc-row__pass" hidden={!open}>
        {open ? (
          <BoardingPass
            tone="paper"
            barcode={route.id}
            header={<p className="pm-label">{cardName} → {p?.name}</p>}
            stub={ok ? (
              <div>
                <p className="pm-label">{unit === 'points' || unit === 'point' ? 'Points that arrive' : 'Miles that arrive'}</p>
                <p className="pmc-pass__big pm-num"><NumberRoll value={result.miles} /></p>
                {after && after.status === 'ok' ? <p className="pmc-pass__after">From {formatDate(after.when)}: {formatNumber(after.miles)}</p> : after ? <p className="pmc-pass__after">From {formatDate(after.when)}: no figure</p> : null}
              </div>
            ) : (
              <p className="pmc-pass__after">The announced change covers this partner&apos;s group but does not name it, so we show no figure from {formatDate(when)}.</p>
            )}
          >
            <div className="pmc-pass__grid">
              {ok ? (
                <>
                  <PassField label="Points that move">{formatNumber(result.pointsUsed)} of {formatNumber(result.asked)} {pointsName}</PassField>
                  <PassField label="Rate">{result.ratio ? describeRatio(result.ratio, pointsName, route.kind) : null}{route.tier !== 'confirmed' ? <> <StatusMark tier={route.tier} /></> : null}</PassField>
                  <PassField label="What limited it" className="pmc-pass__wide">{limitText(data, result, pointsName) ?? 'Nothing: the whole balance moves.'}{result.transactions > 1 ? ` Takes ${formatNumber(result.transactions)} transfers.` : ''}</PassField>
                </>
              ) : null}
              <PassField label="Cap" className="pmc-pass__wide">{routeAllowanceLines(data, route, result.card, pointsName, when).join('. ') || 'No cap stated'}</PassField>
              <PassField label="Minimum">
                {mins.length ? <Pills pills={mins} /> : null}
                <span className="pmc-pass__exact">{minText ?? 'None stated'}</span>
              </PassField>
              <PassField label="Transfer time">
                <ArrivalText time={route.time} />
              </PassField>
              {route.fee ? <PassField label="Fee">{route.fee}</PassField> : null}
            </div>
            <Link href={`/programs/${route.programme}`} className="pmc-pass__link">All cards that reach {progShort(route.programme)} <span aria-hidden>→</span></Link>
          </BoardingPass>
        ) : null}
      </div>
    </li>
  )
}

/** A shared allowance: its meter, its partners, and the split planner that drains it. */
function SectionView({ section, card, cardName, pointsName, points, when }: {
  section: RouteSection
  card: string
  cardName: string
  pointsName: string
  points: number
  when: When
}) {
  const allowance = sectionAllowance(data, card, section, when)
  const canSplit = section.kind === 'allowance' && section.routes.length >= 2 && Boolean(allowance)
  const [openRow, setOpenRow] = useState<string | null>(null)
  const [splitOn, setSplitOn] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [rawAmounts, setAmounts] = useState<Record<string, number>>({})
  const headId = useId()

  const numbered = section.routes.filter((r) => termsAt(data, r, when).status === 'ok')
  const results = useMemo(() => new Map(section.routes.map((r) => [r.programme, transfer(data, card, r.programme, points, when)])), [section.routes, card, points, when])

  // The split never asks for more than the balance: later partners get what earlier ones leave.
  const amounts = useMemo(() => {
    let left = points
    const next: Record<string, number> = {}
    for (const p of picked) {
      next[p] = Math.max(0, Math.min(rawAmounts[p] ?? 0, left))
      left -= next[p]
    }
    return next
  }, [rawAmounts, picked, points])

  const startSplit = () => {
    const first = numbered.slice(0, 2).map((r) => r.programme)
    const each = Math.floor(points / Math.max(1, first.length) / 100) * 100
    setPicked(first)
    setAmounts(Object.fromEntries(first.map((p) => [p, each])))
    setSplitOn(true)
  }
  const toggle = (programme: string) => {
    if (picked.includes(programme)) {
      setPicked(picked.filter((p) => p !== programme))
      return
    }
    if (picked.length >= MAX_SPLIT) return
    const used = picked.reduce((s, p) => s + (amounts[p] ?? 0), 0)
    setAmounts({ ...amounts, [programme]: Math.max(0, points - used) })
    setPicked([...picked, programme])
  }

  const allocation = useMemo(
    () => (splitOn && picked.length ? allocate(data, card, picked.map((p) => ({ programme: p, points: amounts[p] ?? 0 })), when) : null),
    [splitOn, picked, amounts, card, when],
  )

  let segments: MeterSegment[] = []
  let asked: number | undefined
  if (allowance) {
    if (allocation) {
      // The first partner solid, the others hatched: each one named in the legend.
      segments = allocation.results.map((r, i) => ({
        id: r.programme,
        label: progShort(r.programme),
        amount: r.allowances.find((s) => s.allowance.id === allowance.allowance.id)?.uses ?? 0,
        current: i === 0,
      }))
    } else {
      const top = numbered[0] ? results.get(numbered[0].programme) : null
      const uses = top?.allowances.find((s) => s.allowance.id === allowance.allowance.id)?.uses ?? 0
      segments = [{ id: 'one', label: 'This balance, sent to one partner', amount: uses, current: true }]
      asked = allowance.allowance.counts === 'card_points' ? points : undefined
    }
  }
  const changeDate = section.routes.every((r) => r.change && r.change.effective === section.routes[0].change?.effective) ? section.routes[0].change?.effective ?? null : null
  const splitPoints = picked.reduce((s, p) => s + (amounts[p] ?? 0), 0)
  const step = points >= 20_000 ? 500 : 100

  return (
    <section className="pmc-section pm-accent" aria-labelledby={headId} style={{ '--accent': section.group ? programmeAccent(section.group === 'Hotels' ? { kind: 'hotel', alliance: null } : { kind: 'airline', alliance: section.group === 'Unaligned' ? null : section.group }) : bankAccent(data.card(card)?.bank ?? '') } as CSSProperties}>
      <header className="pmc-section__head">
        <div>
          <h3 id={headId} className="pmc-section__title">{section.title}</h3>
          <p className="pmc-section__meta">
            {formatNumber(section.routes.length)} {section.routes.length === 1 ? 'partner' : 'partners'}
            {section.kind === 'allowance' ? ' share one allowance' : null}
            {changeDate && when === 'today' ? <> · <span className="pmc-tag">Rates change {formatDate(changeDate)}</span></> : null}
          </p>
        </div>
        {canSplit ? (
          <button type="button" className="pm-chip" aria-pressed={splitOn} onClick={() => (splitOn ? setSplitOn(false) : startSplit())}>
            {splitOn ? 'Done splitting' : 'Split between partners'}
          </button>
        ) : null}
      </header>

      {allowance ? (
        <CapMeter className="pmc-section__meter" allowance={allowance.allowance} pointsName={pointsName} segments={segments} asked={asked} />
      ) : null}

      {splitOn && allocation ? (
        <div className="pmc-split" role="group" aria-label={`Split ${pointsName} between ${section.title} partners`}>
          <p className="pmc-split__intro">Tick up to three partners below, then share your balance between them. Each one draws on what the others leave of the allowance.</p>
          <ul className="pmc-split__list">
            {allocation.results.map((r) => {
              const others = splitPoints - (amounts[r.programme] ?? 0)
              const max = Math.max(0, points - others)
              const value = amounts[r.programme] ?? 0
              return (
                <li key={r.programme} className="pmc-split__item">
                  <div className="pmc-split__top">
                    <ProgrammeMark slug={r.programme} size={22} kind={r.route?.kind ?? 'airline'} />
                    <span className="pmc-split__name">{progShort(r.programme)}</span>
                    <span className="pmc-split__out pm-num"><NumberRoll value={r.miles} align="end" srSuffix={unitWord(r.route?.kind ?? 'airline', r.miles)} /> <small>{unitWord(r.route?.kind ?? 'airline', r.miles)}</small></span>
                  </div>
                  <input
                    type="range"
                    className="pmc-split__range"
                    min={0}
                    max={max}
                    step={step}
                    value={Math.min(value, max)}
                    aria-label={`${pointsName} to ${progName(r.programme)}`}
                    aria-valuetext={`${formatNumber(value)} ${pointsName}`}
                    onChange={(e) => setAmounts((a) => ({ ...a, [r.programme]: Number(e.target.value) }))}
                    style={{ '--fill': max > 0 ? Math.min(value, max) / max : 0 } as CSSProperties}
                  />
                  <p className="pmc-split__note">
                    {formatNumber(value)} asked, {formatNumber(r.pointsUsed)} move
                    {r.pointsUsed < value ? ' (the allowance ran out)' : ''}
                  </p>
                </li>
              )
            })}
          </ul>
          <p className="pmc-split__left">
            Left in your balance: <strong className="pm-num">{formatNumber(Math.max(0, points - allocation.results.reduce((s, r) => s + r.pointsUsed, 0)))}</strong> {pointsName}
          </p>
        </div>
      ) : null}

      <ul className="pmc-rows">
        {section.routes.map((r, i) => (
          <RouteRow
            key={r.id}
            open={openRow === r.id}
            onToggle={() => setOpenRow((o) => (o === r.id ? null : r.id))}
            col={(i % 2) as 0 | 1}
            route={r}
            result={results.get(r.programme) as TransferResult}
            when={when}
            pointsName={pointsName}
            cardName={cardName}
            sharedChange={Boolean(changeDate)}
            split={splitOn ? { on: true, checked: picked.includes(r.programme), disabled: picked.length >= MAX_SPLIT || termsAt(data, r, when).status !== 'ok', toggle: () => toggle(r.programme) } : undefined}
          />
        ))}
      </ul>
    </section>
  )
}

/** Where the points go: every route, grouped by what limits it, live with the page's balance and date. */
export function RouteList() {
  const { card, points, when } = useCardPage()
  const c = data.card(card)
  const sections = useMemo(() => routeSections(data, card, when), [card, when])
  const unconfirmed = unconfirmedRoutes(data, card)
  if (!c) return null
  return (
    <div className="pmc-routes">
      {sections.map((s) => (
        <SectionView key={s.id} section={s} card={card} cardName={c.name} pointsName={c.pointsName} points={points} when={when} />
      ))}
      {unconfirmed.length ? (
        <section className="pmc-section" aria-label="Routes we could not confirm">
          <header className="pmc-section__head"><div><h3 className="pmc-section__title">Could not confirm</h3></div></header>
          <ul className="pmc-unconfirmed">
            {unconfirmed.map((r) => (
              <li key={r.id}>
                <ProgrammeMark slug={r.programme} size={30} kind={r.kind} />
                <div>
                  <Link href={`/programs/${r.programme}`} className="pmc-row__title hover:text-accent">{progName(r.programme)}</Link>
                  <UnconfirmedNote className="mt-1" />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
