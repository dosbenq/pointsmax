'use client'

import { useMemo, useState } from 'react'
import { CapMeter } from '@/components/ui/CapMeter'
import { CardObject } from '@/components/ui/CardObject'
import { LiveRegion } from '@/components/ui/live-region'
import { PointsInput } from '@/components/ui/PointsInput'
import { allocate, allowancesForCard, type TransferResult } from '@/lib/guide/calc'
import { allowanceScope, formatNumber, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import './guides.css'

function Send({ title, card, programme, onProgramme, options, points, onPoints, result, max, second = false }: {
  title: string
  card: string
  programme: string
  onProgramme: (p: string) => void
  options: string[]
  points: number
  onPoints: (n: number) => void
  result: TransferResult
  max: number
  second?: boolean
}) {
  const c = data.card(card)!
  const unit = unitWord(data.programme(programme)?.kind ?? 'airline')
  return (
    <div className="grid gap-3">
      <label className="pm-g-select">
        <span className="pm-label">{title}</span>
        <select value={programme} onChange={(e) => onProgramme(e.target.value)}>
          {options.map((o) => <option key={o} value={o}>{data.programme(o)?.name ?? o}</option>)}
        </select>
      </label>
      <PointsInput value={points} onChange={onPoints} unit={c.pointsName} label="Points to send" presets={[]} size="md" max={max} />
      <p className="text-[0.9375rem] text-fg-soft">
        <strong className="text-fg">{formatNumber(result.pointsUsed)}</strong> move, <strong className="text-fg">{formatNumber(result.miles)} {unit}</strong> arrive
        {result.pointsUsed < points ? <>; {formatNumber(points - result.pointsUsed)} stay on the card{second ? ', because the first transfer used the allowance' : ', over the allowance'}</> : null}.
      </p>
    </div>
  )
}

/**
 * The allowance, felt: pick a card, send points to two partners that share
 * one allowance, and watch the meter drain; the second transfer gets only
 * what the first left. Every other allowance on the card is shown beside it.
 */
export function CapsIsland({ cards, initial }: { cards: string[]; initial: string }) {
  const capped = cards.filter((c) => allowancesForCard(data, c).some((a) => a.programmes.length > 1 && a.allowance.counts === 'card_points'))
  const [card, setCard] = useState(capped.includes(initial) ? initial : capped[0])
  const c = data.card(card)!
  const allowances = useMemo(() => allowancesForCard(data, card), [card])
  const shared = allowances.filter((a) => a.allowance.counts === 'card_points' && a.programmes.length > 1).sort((a, b) => b.programmes.length - a.programmes.length)[0]
  const [first, setFirst] = useState(shared?.programmes[0] ?? '')
  const [second, setSecond] = useState(shared?.programmes[1] ?? '')
  const amount = shared?.allowance.amount ?? 0
  const [a, setA] = useState(Math.round((amount * 2) / 3))
  const [b, setB] = useState(Math.round((amount * 2) / 3))

  const pickCard = (slug: string) => {
    setCard(slug)
    const s = allowancesForCard(data, slug).filter((x) => x.allowance.counts === 'card_points' && x.programmes.length > 1).sort((x, y) => y.programmes.length - x.programmes.length)[0]
    setFirst(s?.programmes[0] ?? '')
    setSecond(s?.programmes[1] ?? '')
    setA(Math.round(((s?.allowance.amount ?? 0) * 2) / 3))
    setB(Math.round(((s?.allowance.amount ?? 0) * 2) / 3))
  }

  const sends = shared && first && second ? allocate(data, card, [{ programme: first, points: a }, { programme: second, points: b }]) : null
  const [r1, r2] = sends?.results ?? []
  const name = (p: string) => data.programme(p)?.shortName ?? p
  const options = shared?.programmes ?? []

  return (
    <div className="pm-g-check">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="pm-label mb-3">Pick a card</legend>
        {capped.map((slug) => {
          const k = data.card(slug)!
          return (
            <label key={slug} className="pm-g-tab cursor-pointer has-[:checked]:shadow-[inset_0_0_0_2px_rgb(var(--pm-fg))] has-[:focus-visible]:outline has-[:focus-visible]:outline-2">
              <input type="radio" name="caps-card" value={slug} checked={slug === card} onChange={() => pickCard(slug)} className="pm-sr" />
              <CardObject card={k} size="xs" tilt={false} shadow={false} />
              <span>{k.name}</span>
            </label>
          )
        })}
      </fieldset>

      {shared && r1 && r2 ? (
        <div className="pm-cx__group">
          <p className="pm-label">{allowanceScope(shared.allowance)} · {formatNumber(shared.programmes.length)} partners</p>
          <div className="mt-4">
            <CapMeter
              allowance={shared.allowance}
              pointsName={c.pointsName}
              segments={[
                { id: 'a', label: name(first), amount: r1.pointsUsed },
                { id: 'b', label: name(second), amount: r2.pointsUsed, current: true },
              ]}
              asked={b}
            />
          </div>
          <div className="pm-g-check__form mt-6 !items-start">
            <Send title="First transfer to" card={card} programme={first} onProgramme={setFirst} options={options.filter((o) => o !== second)} points={a} onPoints={setA} result={r1} max={amount * 2} />
            <Send title="Then to" card={card} programme={second} onProgramme={setSecond} options={options.filter((o) => o !== first)} points={b} onPoints={setB} result={r2} max={amount * 2} second />
          </div>
          <LiveRegion text={`${formatNumber(r1.pointsUsed)} to ${name(first)}, ${formatNumber(r2.pointsUsed)} to ${name(second)}`} />
        </div>
      ) : null}

      {allowances.length > 1 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {allowances.filter((x) => x !== shared).map((x) => (
            <div key={x.allowance.id} className="pm-cx__unclear">
              <CapMeter allowance={x.allowance} pointsName={c.pointsName} segments={[]} legend={false} />
              <p className="mt-2 text-[0.8125rem] text-fg-muted">{x.programmes.map(name).join(', ')}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
