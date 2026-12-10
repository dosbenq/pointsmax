'use client'

import Link from 'next/link'
import { useMemo, useState, type ReactNode } from 'react'
import { WalletButton } from '@/components/ui/WalletButton'
import { ProgrammeMark } from '@/components/guide/art/emblems/ProgrammeMark'
import { CardObject } from '@/components/ui/CardObject'
import { RankedPick, TargetBlock } from '@/components/ui/editorial'
import { LiveRegion } from '@/components/ui/live-region'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { PointsInput } from '@/components/ui/PointsInput'
import { StatusMark } from '@/components/ui/StatusMark'
import { WhenSwitch } from '@/components/ui/WhenSwitch'
import { allowancesFor, changeDates, termsAt, type When } from '@/lib/guide/calc'
import { allowanceText, formatDate, formatNumber, periodCount, ratioText, unitWord } from '@/lib/guide/calc/format'
import { bankAccent, programmeAccent } from '@/lib/guide/accents'
import { data } from '@/lib/guide/client-data'
import { useToday } from '../changes/DateAware'
import { reachPicks, reachRows, type ReachPick } from './picks'
import { useFlip } from './useFlip'
import './guides.css'
import { arrivalText } from '@/components/ui/terms'
import { TransitionLink } from '@/components/ui/view-transitions'

const TARGET_PRESETS = [10_000, 25_000, 50_000, 1_00_000, 2_00_000]

function capText(pick: Pick<ReachPick, 'route' | 'cards'>, when: When): string {
  const terms = termsAt(data, pick.route, when)
  if (terms.caps === null) return 'None stated'
  if (terms.caps.length === 0) return 'No maximum'
  const card = data.card(pick.cards[0])!
  const a = allowancesFor(pick.route, card.slug, terms.caps)[0]
  if (!a) return terms.caps.some((c) => c.period === 'transaction') ? 'A limit per transfer only' : 'None stated'
  return `${allowanceText(a, card.pointsName)}${a.shared && a.sharedWith ? `, shared by ${a.sharedWith}` : ''}`
}

function PickView({ pick, programme, when, target }: { pick: ReachPick; programme: string; when: When; target: number }) {
  const card = data.card(pick.cards[0])!
  const p = data.programme(programme)!
  const unit = unitWord(p.kind)
  const others = pick.cards.slice(1).filter((c) => !c.endsWith('other-eligible-cards')).map((c) => data.card(c)?.name ?? c)
  const min = pick.route.min
  const specs: [string, ReactNode][] = [
    ['Rate', <span key="r" className="inline-flex items-center gap-2">{pick.need.ratio ? ratioText(pick.need.ratio) : ''} <StatusMark tier={pick.route.tier} /></span>],
    ['Cap', capText(pick, when)],
  ]
  if (min?.points) specs.push(['Minimum', `${formatNumber(min.points)} ${card.pointsName}${min.multipleOf && min.multipleOf > 1 ? `, in steps of ${formatNumber(min.multipleOf)}` : ''}`])
  if (pick.route.time) specs.push(['Arrives', arrivalText(pick.route.time)])
  if (pick.route.fee) specs.push(['Fee', pick.route.fee])
  if (others.length) specs.push(['Same terms on', others.join(', ')])
  return (
    <RankedPick
      id={`pick-${card.slug}`}
      rank={pick.rank}
      job={pick.job.label}
      accent={bankAccent(card.bank)}
      title={<TransitionLink href={`/cards/${card.slug}`} className="hover:underline">{card.name}</TransitionLink>}
      subtitle={`To ${p.name}${card.availability === 'closed' ? ' · closed to new applicants' : ''}`}
      marker={<StatusMark tier={pick.route.tier} compact />}
      hero={
        <span className="pm-g-hero">
          <NumberRoll value={pick.need.pointsNeeded} srSuffix={card.pointsName} />
          <span className="pm-g-hero__unit">{card.pointsName}</span>
          <span className="pm-g-hero__sub">for {formatNumber(target)} {unit}{pick.need.fitsInOnePeriod ? ', in one go' : pick.need.binding ? `, over ${periodCount(pick.need.periods, pick.need.binding.period, /calendar/i.test(pick.need.binding.per ?? ''))}` : ''}</span>
        </span>
      }
      verdict={pick.verdict}
      specs={specs}
      media={<CardObject card={card} size="sm" transitionName />}
      action={<WalletButton card={card.slug} name={card.name} openLink />}
    />
  )
}

/**
 * The live body of a "reach a programme" guide: the Target block (what every
 * pick is chasing, set by the reader), the date switch, the engine's ranked
 * picks re-ranking in place, and every card that reaches the programme.
 * Renders the example target on the server; the same frame hydrates.
 */
export function ReachIsland({ reach, buildDate }: { reach: { programme: string; target: number }[]; buildDate: string }) {
  const [active, setActive] = useState(0)
  const [targets, setTargets] = useState(() => reach.map((r) => r.target))
  const [touched, setTouched] = useState(false)
  const [when, setWhen] = useState<When>('today')
  const asOf = useToday(buildDate)
  const programme = reach[active].programme
  const target = targets[active]
  const p = data.programme(programme)!
  const unit = unitWord(p.kind)
  const picks = useMemo(() => reachPicks(data, programme, target, when, { asOf }), [programme, target, when, asOf])
  const rows = useMemo(() => reachRows(data, programme, target, when), [programme, target, when])
  const dates = useMemo(() => changeDates(data, data.routesForProgramme(programme).flatMap((r) => r.cards)), [programme])
  const listRef = useFlip<HTMLOListElement>(picks.map((x) => x.route.id).join('|'))
  const top = picks[0]

  return (
    <div className="pm-g-reach">
      {reach.length > 1 ? (
        <div className="pm-g-tabs" role="tablist" aria-label="Programme">
          {reach.map((r, i) => {
            const prog = data.programme(r.programme)!
            return (
              <button key={r.programme} type="button" role="tab" aria-selected={i === active} className="pm-g-tab" onClick={() => setActive(i)}>
                <ProgrammeMark slug={r.programme} size={30} kind={prog.kind} />
                <span>{prog.shortName}</span>
              </button>
            )
          })}
        </div>
      ) : null}

      <TargetBlock
        label="The target"
        accent={programmeAccent(p)}
        target={
          <span className="pm-g-target">
            <ProgrammeMark slug={programme} size={56} kind={p.kind} />
            <span><NumberRoll value={target} /> <span className="pm-g-target__unit">{p.name} {unit}</span></span>
          </span>
        }
        note={top ? <>What every pick below is chasing. Fewest points: {formatNumber(top.need.pointsNeeded)} {data.card(top.cards[0])!.pointsName} from {data.card(top.cards[0])!.name}.</> : 'No card reaches this programme with a number on this date.'}
      >
        <div className="pm-g-target__controls">
          <PointsInput
            value={target}
            onChange={(n) => { setTargets((t) => t.map((x, i) => (i === active ? n : x))); setTouched(true) }}
            unit={unit}
            label={`${p.shortName} ${unit} you want`}
            hint={touched ? undefined : 'An example target. Set your own.'}
            presets={TARGET_PRESETS}
            size="md"
            min={1_000}
            max={10_00_000}
          />
          {dates.length ? <WhenSwitch dates={dates} value={when} onChange={setWhen} label="Rates on" /> : null}
        </div>
      </TargetBlock>
      <LiveRegion text={top ? `${data.card(top.cards[0])!.name} takes the fewest points: ${formatNumber(top.need.pointsNeeded)}` : 'No card has a number'} />

      <p className="pm-g-order">Ordered by the points each card needs for the target, within its caps; at the same number, a rate the bank confirms comes first. At most two cards from one bank.</p>
      <ol ref={listRef} className="pm-g-picks">
        {picks.map((pick) => (
          <li key={pick.route.id} data-flip={pick.route.id}>
            <PickView pick={pick} programme={programme} when={when} target={target} />
          </li>
        ))}
      </ol>

      <section className="pm-g-every" aria-labelledby="every-h">
        <h2 id="every-h" className="pm-g-every__title">Every card that reaches {p.name}</h2>
        <p className="pm-g-every__sub">For {formatNumber(target)} {unit}{when === 'today' ? ', today' : `, from ${formatDate(when)}`}.</p>
        <ul className="pm-g-every__list">
          {rows.map((r) => {
            const card = data.card(r.cards[0])!
            const n = r.need
            return (
              <li key={r.route.id} className="pm-g-every__row">
                <span className="pm-g-every__card">
                  <Link href={`/cards/${card.slug}`}>{r.cards.filter((c) => !c.endsWith('other-eligible-cards')).map((c) => data.card(c)?.name ?? c).join(', ') || card.name}</Link>
                </span>
                {n.status === 'ok' ? (
                  <>
                    <span className="pm-g-every__rate">{n.ratio ? ratioText(n.ratio) : ''} <StatusMark tier={r.route.tier} compact /></span>
                    <span className="pm-g-every__need">{n.reachable ? <>{formatNumber(n.pointsNeeded)} <span>{card.pointsName}{n.periods > 1 && n.binding ? `, ${periodCount(n.periods, n.binding.period)}` : ''}</span></> : <span>Cap too small</span>}</span>
                  </>
                ) : (
                  <span className="pm-g-every__none">{n.status === 'unclear' ? 'No new rate from the notice' : <StatusMark tier="unconfirmed" />}</span>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
