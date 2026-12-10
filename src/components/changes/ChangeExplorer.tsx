'use client'

import { useMemo, useState, type CSSProperties } from 'react'
import { ProgrammeMark } from '@/components/guide/art/emblems/ProgrammeMark'
import { CapMeter } from '@/components/ui/CapMeter'
import { LiveRegion } from '@/components/ui/live-region'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { DEFAULT_PRESETS, PointsInput } from '@/components/ui/PointsInput'
import { StatusMark } from '@/components/ui/StatusMark'
import { transfer, type Ratio } from '@/lib/guide/calc'
import { allowanceText, formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { beforeTheDate, cardChange, fractionWords, type AllowanceShift, type ChangeBand } from '../guides/changes'
import { useToday } from './DateAware'
import './changes.css'

const MAX_MARKS = 6
/** Programme names shown before "and N more" (the rest open in place). */
const NAMES_SHOWN = 4

function listWords(names: string[]): string {
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

function Marks({ programmes }: { programmes: string[] }) {
  const shown = programmes.slice(0, MAX_MARKS)
  const more = programmes.length - shown.length
  const names = programmes.map((p) => data.programme(p)?.shortName ?? p)
  return (
    <div className="pm-cx__marks">
      <span className="pm-cx__mark-row" aria-hidden>
        {shown.map((p) => <ProgrammeMark key={p} slug={p} size={28} kind={data.programme(p)?.kind} />)}
        {more > 0 ? <span className="pm-cx__more">+{formatNumber(more)}</span> : null}
      </span>
      {names.length <= NAMES_SHOWN + 1 ? (
        <span className="pm-cx__names">{listWords(names)}</span>
      ) : (
        <details className="pm-cx__names pm-cx__names--more">
          <summary>{names.slice(0, NAMES_SHOWN).join(', ')} <span className="pm-cx__names-more">and {formatNumber(names.length - NAMES_SHOWN)} more</span></summary>
          <span className="pm-cx__names-rest">{listWords(names.slice(NAMES_SHOWN))}</span>
        </details>
      )}
    </div>
  )
}

function Rate({ ratio }: { ratio: Ratio | null }) {
  return ratio ? <span className="pm-num pm-cx__rate">{ratioText(ratio)}</span> : <span className="pm-cx__none">No new rate</span>
}

/** One allowance (Group A or B) before and after: rate, what the balance makes, what a full allowance makes, and the meters. */
function GroupBlock({ card, shift, band, points, effective, ahead, used, onUsed }: {
  card: string
  shift: AllowanceShift
  band: ChangeBand | undefined
  points: number
  effective: string
  ahead: boolean
  used: number
  onUsed: (n: number) => void
}) {
  const c = data.card(card)!
  const best = shift.bestBefore
  const kind = best ? data.programme(best.programme)?.kind ?? 'airline' : 'airline'
  const unit = unitWord(kind)
  // Today, after what has already moved this year; after the date, from a new allowance.
  const now = best ? transfer(data, card, best.programme, points, 'today', { ledger: shift.before ? { [shift.before.id]: ahead ? used : 0 } : {} }) : null
  const later = shift.bestAfter ? transfer(data, card, shift.bestAfter.programme, points, effective) : null
  const arithmetic = ahead ? beforeTheDate(data, card, shift, points, used, effective) : null
  const fraction = band ? fractionWords(band.factor) : null
  const title = shift.group ? `Group ${shift.group}` : 'All partners'
  return (
    <div className="pm-cx__group" role="group" aria-label={title}>
      <header className="pm-cx__group-head">
        <h3 className="pm-cx__group-title">{title}{band?.tier === 'reported' ? <StatusMark tier="reported" compact /> : null}</h3>
        {fraction ? <p className="pm-cx__fraction">{fraction} {unit} per {c.pointsName.replace(/s$/, '')}</p> : null}
      </header>
      {band ? <Marks programmes={band.programmes} /> : null}

      <dl className="pm-cx__grid">
        <div className="pm-cx__row">
          <dt>Rate</dt>
          <dd data-col="before"><Rate ratio={band?.before ?? best?.ratio ?? null} /></dd>
          <dd data-col="after"><Rate ratio={band?.after ?? shift.bestAfter?.ratio ?? null} /></dd>
        </div>
        <div className="pm-cx__row pm-cx__row--hero">
          <dt>Your balance makes</dt>
          <dd data-col="before">
            <NumberRoll value={now?.miles ?? 0} srSuffix={unit} className="pm-cx__big" />
            <span className="pm-cx__note">{unit}{now && now.pointsUsed < points ? ` · ${formatNumber(now.pointsUsed)} move${ahead && used > 0 ? ', after this year’s earlier transfers' : ', the rest is over the cap'}` : ''}</span>
          </dd>
          <dd data-col="after">
            {later ? (
              <>
                <NumberRoll value={later.miles} srSuffix={unit} className="pm-cx__big" />
                <span className="pm-cx__note">{unit}{later.pointsUsed < points ? ` · ${formatNumber(later.pointsUsed)} move, the rest is over the cap` : ''}</span>
              </>
            ) : <span className="pm-cx__none">No number</span>}
          </dd>
        </div>
        <div className="pm-cx__row">
          <dt>A full year’s allowance</dt>
          <dd data-col="before">{shift.fullBefore !== null ? <><span className="pm-tabular font-semibold">{formatNumber(shift.fullBefore)}</span> {unit}</> : <span className="pm-cx__none">No number</span>}</dd>
          <dd data-col="after">{shift.fullAfter !== null ? <><span className="pm-tabular font-semibold">{formatNumber(shift.fullAfter)}</span> {unit}</> : <span className="pm-cx__none">No number</span>}</dd>
        </div>
        <div className="pm-cx__row pm-cx__row--meters">
          <dt>Allowance used</dt>
          <dd data-col="before">
            {shift.before ? (
              <CapMeter
                allowance={shift.before}
                pointsName={c.pointsName}
                legend={false}
                title={allowanceText(shift.before, c.pointsName)}
                segments={[
                  ...(ahead && used > 0 ? [{ id: 'earlier', label: 'Moved earlier this year', amount: Math.min(used, shift.before.amount) }] : []),
                  { id: 'this', label: 'This transfer', amount: now?.pointsUsed ?? 0, current: true },
                ]}
                asked={points}
              />
            ) : null}
          </dd>
          <dd data-col="after">
            {shift.after ? (
              <CapMeter
                allowance={shift.after}
                pointsName={c.pointsName}
                legend={false}
                title={allowanceText(shift.after, c.pointsName)}
                segments={[{ id: 'this', label: 'This transfer', amount: later?.pointsUsed ?? 0, current: true }]}
                asked={later ? points : undefined}
              />
            ) : null}
          </dd>
        </div>
      </dl>

      {arithmetic && shift.before ? (
        <div className="pm-cx__before">
          <PointsInput
            value={used}
            onChange={(n) => onUsed(Math.min(n, shift.before!.amount))}
            unit={c.pointsName}
            label={`Already moved to ${title} partners this year`}
            presets={[]}
            slider={false}
            size="sm"
            max={shift.before.amount}
          />
          <p className="pm-cx__before-text">
            {arithmetic.left > 0 ? (
              <>
                <strong>{formatNumber(arithmetic.left)} {c.pointsName}</strong> of this year’s allowance {arithmetic.freshOnDate ? 'is left, and it ends with the year' : 'is left'}. Moved now, {formatNumber(arithmetic.now.pointsUsed)} of your balance make <strong>{formatNumber(arithmetic.now.miles)} {unit}</strong>
                {arithmetic.later ? <>; the same points make {formatNumber(arithmetic.later.miles)} from {formatDate(effective)}</> : null}.
              </>
            ) : (
              <>This year’s allowance is used up, so nothing more moves before {formatDate(effective)} at today’s rate.</>
            )}
          </p>
        </div>
      ) : null}
    </div>
  )
}

/**
 * A card's announced rate change, felt: one balance drives two columns
 * (before the date and from it) per allowance, with the rate, what the
 * balance makes, what a full allowance makes and the cap meters; before the
 * date, the arithmetic of acting first. Partners the notice does not clearly
 * cover are listed with no new number.
 */
export function ChangeExplorer({ card, effective, buildDate, accent }: { card: string; effective: string; buildDate: string; accent?: string }) {
  const change = useMemo(() => cardChange(data, card, effective), [card, effective])
  const [points, setPoints] = useState(EXAMPLE_POINTS)
  const [touched, setTouched] = useState(false)
  const [used, setUsed] = useState<Record<string, number>>({})
  const today = useToday(buildDate)
  const ahead = effective > today
  const c = data.card(card)
  if (!change || !c) return null
  const firstBand = (group: string | null) => change.bands.find((b) => b.group === group && b.after !== null) ?? change.bands.find((b) => b.group === group)
  const unclear = change.bands.filter((b) => b.after === null)
  const summary = change.allowances.map((s) => {
    const best = s.bestBefore
    const now = best ? transfer(data, card, best.programme, points, 'today').miles : 0
    const later = s.bestAfter ? transfer(data, card, s.bestAfter.programme, points, effective).miles : null
    return `${s.group ? `Group ${s.group}` : 'All partners'}: ${formatNumber(now)} before, ${later === null ? 'no number' : formatNumber(later)} after`
  }).join('. ')

  return (
    <div className="pm-cx pm-accent" style={accent ? ({ '--accent': accent } as CSSProperties) : undefined}>
      <div className="pm-cx__controls">
        <PointsInput
          value={points}
          onChange={(n) => { setPoints(n); setTouched(true) }}
          unit={c.pointsName}
          label="Your balance"
          hint={touched ? undefined : 'An example balance. Type your own.'}
          size="md"
          presets={DEFAULT_PRESETS.slice(0, 4)}
        />
        <LiveRegion text={summary} />
      </div>
      <div className="pm-cx__cols" aria-hidden>
        <span />
        <span data-col="before">{ahead ? 'Today' : `Before ${formatDate(effective)}`}</span>
        <span data-col="after">{ahead ? 'From' : 'Since'} {formatDate(effective)}</span>
      </div>
      <div className="pm-cx__groups">
        {change.allowances.map((s) => (
          <GroupBlock
            key={s.key}
            card={card}
            shift={s}
            band={firstBand(s.group)}
            points={points}
            effective={effective}
            ahead={ahead}
            used={used[s.key] ?? 0}
            onUsed={(n) => setUsed((u) => ({ ...u, [s.key]: n }))}
          />
        ))}
      </div>
      {unclear.length ? (
        <div className="pm-cx__unclear">
          <p className="pm-label">No new rate from the notice</p>
          <ul>
            {unclear.map((b) => (
              <li key={b.key}>
                <span className="pm-cx__unclear-group">{b.group ? `Group ${b.group}` : 'Partners'} at <span className="pm-tabular">{ratioText(b.before)}</span> today</span>
                <span className="pm-cx__unclear-names">{b.programmes.map((p) => data.programme(p)?.shortName ?? p).join(', ')}</span>
              </li>
            ))}
          </ul>
          <p className="pm-cx__unclear-note">The notice gives one new ratio per group without naming these partners, so we show no number for them from {formatDate(effective)}.</p>
        </div>
      ) : null}
    </div>
  )
}
