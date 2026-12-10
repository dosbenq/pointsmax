'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { changeDates, planGoals, reachTarget, type Need, type When } from '@/lib/guide/calc'
import { formatDate, formatNumber, periodCount, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useHydrated, useWallet } from '@/lib/guide/store/wallet-store'
import { CardObject } from '../ui/CardObject'
import { LiveRegion } from '../ui/live-region'
import { PointsInput } from '../ui/PointsInput'
import { StatusMark, UnconfirmedNote } from '../ui/StatusMark'
import { WhenSwitch } from '../ui/WhenSwitch'
import { useFlight } from '../ui/FlightPath'
import { capWords, DEFAULT_TARGET, listNames, TARGET_PRESETS } from './facts'
import { TargetPass } from './TargetPass'
import { useFlip } from './use-flip'

/** How many results show as full boarding passes; the rest are compact rows. */
export const PASSES = 4
/** Rows shown before "Show the other N cards". */
const ROWS = 10
const MAX_TARGET = 50_00_000

/** The job label for a result: computed from its place in the ranking, never asserted. */
function jobFor(n: Need, i: number, ranked: Need[]): string {
  if (n.best) return 'Fewest points'
  const firstConfirmed = ranked.find((x) => x.status === 'ok' && x.reachable && x.tier === 'confirmed')
  if (firstConfirmed === n && ranked[0]?.tier === 'reported') return 'Fewest points at a confirmed rate'
  const firstOnePeriod = ranked.find((x) => x.status === 'ok' && x.fitsInOnePeriod)
  if (firstOnePeriod === n && ranked[0] && !ranked[0].fitsInOnePeriod) return 'Fewest points in one go'
  return `Option ${i + 1}`
}

function readTarget(): number | null {
  const v = Number(new URLSearchParams(window.location.search).get('target'))
  return Number.isFinite(v) && v > 0 ? Math.min(MAX_TARGET, Math.floor(v)) : null
}

/**
 * The Target block's instrument: "I need N miles in this programme", today or
 * after an announced change. Every card that gets there, ranked by the engine
 * (fewest points, confirmed before reported, then periods); the reader's own
 * wallet first when they have one. The default state (an example target,
 * today) is prerendered; the target is mirrored to ?target= for sharing.
 */
export function ReachTarget({ programme }: { programme: string }) {
  const p = data.programme(programme)
  const hydrated = useHydrated()
  // The typed target wins; otherwise ?target= from a shared link (read after hydration); otherwise the example.
  const [typed, setTyped] = useState<number | null>(null)
  const fromUrl = hydrated ? readTarget() : null
  const target = typed ?? fromUrl ?? DEFAULT_TARGET
  const touched = typed !== null || fromUrl !== null
  const setTarget = (v: number) => setTyped(v)
  const [when, setWhen] = useState<When>('today')
  const flight = useFlight()
  const list = useRef<HTMLDivElement>(null)
  const { state } = useWallet()

  useEffect(() => {
    if (!touched) return
    const url = new URL(window.location.href)
    url.searchParams.set('target', String(target))
    window.history.replaceState(window.history.state, '', url)
  }, [target, touched])

  const dates = useMemo(() => changeDates(data, data.routesForProgramme(programme).flatMap((r) => r.cards)).filter((d) => data.routesForProgramme(programme).some((r) => r.change?.effective === d)), [programme])
  const ranking = useMemo(() => reachTarget(data, programme, target, when), [programme, target, when])
  const numbered = ranking.filter((n) => n.status === 'ok')
  const unnumbered = ranking.filter((n) => n.status !== 'ok')
  const top = numbered.find((n) => n.reachable)

  const walletCards = hydrated ? state.cards.map((c) => c.card) : []
  const mine = walletCards.length ? reachTarget(data, programme, target, when, { cards: walletCards }) : []
  const holdings = hydrated ? state.cards.map((c) => ({ card: c.card, balance: c.balance })) : []
  const withBalances = holdings.some((h) => typeof h.balance === 'number' && h.balance > 0)
  const plan = walletCards.length ? planGoals(data, holdings, [{ programme, target }], when)[0] : null

  useFlip(list, `${target}|${when}`)
  useEffect(() => {
    flight.play()
  }, [target, when]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return null
  const unit = unitWord(p.kind, target)
  const reachable = numbered.filter((n) => n.reachable)
  const slow = reachable.filter((n) => n.periods > 1).length
  const summary = top
    ? `Fewest points: ${formatNumber(top.pointsNeeded)} ${data.card(top.card)?.pointsName} from ${data.card(top.card)?.name}. ${formatNumber(reachable.length)} ${reachable.length === 1 ? 'card gets' : 'cards get'} there${slow ? `; ${formatNumber(slow)} of them need more than one ${top.period ?? 'year'} because of caps` : ''}.`
    : `No card we can put a number on reaches ${p.shortName}${when !== 'today' ? ` from ${formatDate(when)}` : ''}.`

  const myNumbered = mine.filter((n) => n.status === 'ok' && n.reachable)
  const myBest = myNumbered[0]
  return (
    <div className="pt-instrument">
      <div className="pt-ask">
        <div className="pt-ask__sentence">
          <p className="pt-ask__lead" aria-hidden>I need</p>
          <PointsInput
            value={target}
            onChange={(v) => setTarget(Math.max(1, v))}
            unit={`${p.shortName} ${unit}`}
            label={`${p.shortName} ${unit} you need`}
            min={1}
            max={MAX_TARGET}
            presets={TARGET_PRESETS}
            slider={false}
            hint={touched ? undefined : 'An example target, not the price of an award'}
          />
        </div>
        {dates.length ? (
          <div className="pt-ask__when">
            <p className="pm-label">Rates</p>
            <WhenSwitch dates={dates} value={when} onChange={setWhen} label="Rates today or after the announced change" />
          </div>
        ) : null}
      </div>

      <p className="pt-summary">{summary}</p>
      <LiveRegion text={summary} />

      {/* The reader's own wallet leads. Room is kept before paint for readers with a wallet (no shift). */}
      <div className="pt-wallet-slot">
        {hydrated && walletCards.length ? (
          <section className="pt-mine" aria-labelledby="pt-mine-title">
            <p className="pm-label">From your wallet</p>
            {myBest ? (
              <>
                <h3 id="pt-mine-title" className="pt-mine__title">
                  {data.card(myBest.card)?.name} gets there with <span className="pm-num">{formatNumber(myBest.pointsNeeded)}</span> {data.card(myBest.card)?.pointsName}
                  {myBest.periods > 1 && myBest.period ? <>, over {periodCount(myBest.periods, myBest.period)}</> : null}.
                  {myBest.tier === 'reported' ? <> <StatusMark tier="reported" /></> : null}
                </h3>
                {withBalances && plan && plan.status === 'ok' ? (
                  <div className="pt-mine__plan">
                    <div className="pt-meter" role="img" aria-label={`${formatNumber(plan.miles)} of ${formatNumber(target)} ${unit} from your balances`}>
                      <span style={{ transform: `scaleX(${Math.min(1, plan.miles / Math.max(1, target))})` }} />
                    </div>
                    <p className="pt-mine__line">
                      Your balances get <strong className="pm-num">{formatNumber(plan.miles)}</strong> of {formatNumber(target)} {unit} {when === 'today' ? 'now, within the caps' : `from ${formatDate(when)}, within the caps`}
                      {plan.shortfall > 0 ? <>; {formatNumber(plan.shortfall)} short, because {plan.limitedBy === 'cap' ? 'a cap stops it' : 'the balances run out'}.</> : '.'}
                    </p>
                    <ul className="pt-mine__sends">
                      {plan.plan.map((c) => (
                        <li key={c.card}>
                          <CardObject card={data.card(c.card)!} size="xs" tilt={false} shadow={false} />
                          <span><strong>{data.card(c.card)?.name}</strong> sends {formatNumber(c.points)} {data.card(c.card)?.pointsName}</span>
                          <span className="pm-num pt-mine__miles">{formatNumber(c.miles)} {unitWord(p.kind, c.miles)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="pt-mine__line">
                    {myNumbered.length > 1 ? <>Also from your wallet: {listNames(myNumbered.slice(1).map((n) => `${data.card(n.card)?.name} (${formatNumber(n.pointsNeeded)})`), 3)}. </> : null}
                    <Link href="/wallet" className="pp-link">Add balances in your wallet</Link> to see how your cards combine within their caps.
                  </p>
                )}
              </>
            ) : (
              <h3 id="pt-mine-title" className="pt-mine__title">None of your {formatNumber(walletCards.length)} {walletCards.length === 1 ? 'card reaches' : 'cards reach'} {p.shortName}{mine.some((n) => n.status === 'unconfirmed') ? ' at a rate we can confirm' : ''}. The ranking below shows which cards do.</h3>
            )}
          </section>
        ) : null}
      </div>

      {numbered.length ? (
        <div ref={list}>
          <ol className="pt-results" aria-label={`Cards ranked by points needed for ${formatNumber(target)} ${unit}`}>
            {numbered.slice(0, ROWS).map((n, i) =>
              i < PASSES ? (
                <li key={n.card} data-flip={n.card} className="pt-results__pass">
                  <TargetPass need={n} rank={i + 1} job={jobFor(n, i, numbered)} run={flight.run} when={when} tone={n.best ? 'ember' : 'paper'} />
                </li>
              ) : (
                <CompactRow key={n.card} need={n} rank={i + 1} when={when} />
              ),
            )}
          </ol>
          {numbered.length > ROWS ? (
            <details className="pt-more">
              <summary>Show the other {formatNumber(numbered.length - ROWS)} {numbered.length - ROWS === 1 ? 'card' : 'cards'}</summary>
              <ol className="pt-results pt-results--more" start={ROWS + 1}>
                {numbered.slice(ROWS).map((n, i) => <CompactRow key={n.card} need={n} rank={ROWS + i + 1} when={when} />)}
              </ol>
            </details>
          ) : null}
        </div>
      ) : null}

      {unnumbered.length ? (
        <div className="pt-unnumbered">
          <p className="pm-label">{unnumbered.some((n) => n.status === 'unclear') ? 'No number on this date' : 'Routes we could not confirm'}</p>
          <p className="pt-unnumbered__names">{listNames(unnumbered.map((n) => data.card(n.card)?.name ?? n.card), 8)}</p>
          {unnumbered.some((n) => n.status === 'unconfirmed') ? <UnconfirmedNote /> : null}
          {unnumbered.some((n) => n.status === 'unclear') ? <p className="pt-unnumbered__note">The announced change covers these routes but does not clearly name this programme, so we show no number after it.</p> : null}
        </div>
      ) : null}
      {top ? <p className="pt-foot">Points move in whole steps and never below the minimum, so a little more can arrive than you asked for. Caps reset each year or month, as the bank sets them.</p> : null}
    </div>
  )
}

function CompactRow({ need, rank, when }: { need: Need; rank: number; when: When }) {
  const card = data.card(need.card)
  if (!card) return null
  const cap = capWords(data, need, when)
  return (
    <li data-flip={need.card} className="pt-row">
      <span className="pt-row__rank pm-num">{rank}</span>
      <CardObject card={card} size="xs" tilt={false} shadow={false} />
      <span className="pt-row__name">
        <Link href={`/cards/${card.slug}`}>{card.name}</Link>
        <span className="pt-row__terms">{cap.short}</span>
      </span>
      <span className="pt-row__pts">
        <span className="pm-num">{need.reachable ? formatNumber(need.pointsNeeded) : 'Out of reach'}</span>
        <span className="pt-row__unit">{card.pointsName}</span>
      </span>
      <StatusMark tier={need.tier} compact className="pt-row__mark" />
    </li>
  )
}

