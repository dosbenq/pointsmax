'use client'

import { useState } from 'react'
import { LiveRegion } from '@/components/ui/live-region'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { DEFAULT_PRESETS, PointsInput } from '@/components/ui/PointsInput'
import { allowancesFor, termsAt, timePill, transfer, type DataIndex } from '@/lib/guide/calc'
import { allowanceText, formatDate, formatNumber, ratioText, TIER_TEXT, unitWord } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { useToday } from '../changes/DateAware'
import './guides.css'

export type CheckTone = 'good' | 'neutral' | 'caution' | 'stop'
export interface CheckResult { id: string; title: string; text: string; tone: CheckTone }

/** The checks for one transfer, from the engine's result and the route's terms. Pure (exported for tests). */
export function preflight(index: DataIndex, card: string, programme: string, points: number, used: number, today: string): { checks: CheckResult[]; miles: number; pointsUsed: number } {
  const route = index.route(card, programme)
  const c = index.card(card)
  if (!route || !c) return { checks: [{ id: 'route', title: 'Route', text: 'This card does not reach this programme.', tone: 'stop' }], miles: 0, pointsUsed: 0 }
  const terms = termsAt(index, route, 'today')
  const allowance = allowancesFor(route, card, terms.caps).find((a) => a.counts === 'card_points')
  const r = transfer(index, card, programme, points, 'today', { ledger: allowance ? { [allowance.id]: used } : {} })
  const checks: CheckResult[] = []
  checks.push(route.tier === 'confirmed'
    ? { id: 'route', title: 'Rate', text: `${ratioText(terms.ratio!)}, confirmed on the bank’s own pages.`, tone: 'good' }
    : route.tier === 'reported'
      ? { id: 'route', title: 'Rate', text: `${ratioText(terms.ratio!)}, reported. ${TIER_TEXT.reported.legend} Check it in your bank’s app first.`, tone: 'caution' }
      : { id: 'route', title: 'Rate', text: TIER_TEXT.unconfirmed.legend, tone: 'stop' })
  if (route.tier === 'unconfirmed') return { checks, miles: 0, pointsUsed: 0 }
  const min = r.limits.find((l) => l.kind === 'minimum')
  checks.push(min
    ? { id: 'minimum', title: 'Minimum', text: `Below the minimum of ${formatNumber(route.min?.points ?? 0)} ${c.pointsName}: nothing moves.`, tone: 'stop' }
    : route.min?.points ? { id: 'minimum', title: 'Minimum', text: `Clears the minimum of ${formatNumber(route.min.points)} ${c.pointsName}.`, tone: 'good' } : { id: 'minimum', title: 'Minimum', text: 'No minimum stated.', tone: 'neutral' })
  const step = r.limits.find((l) => l.kind === 'step')
  checks.push(step && step.kind === 'step'
    ? { id: 'steps', title: 'Steps', text: `Points move in steps of ${formatNumber(step.step)}, so ${formatNumber(step.dropped)} stay on the card.`, tone: 'caution' }
    : { id: 'steps', title: 'Steps', text: 'The amount fits the bank’s steps exactly.', tone: 'good' })
  const cut = r.limits.find((l) => l.kind === 'allowance')
  checks.push(cut && allowance
    ? { id: 'allowance', title: 'Allowance', text: `Only ${formatNumber(cut.kind === 'allowance' ? cut.allowed : 0)} fit in what is left of ${allowanceText(allowance, c.pointsName)}${allowance.shared ? ', which other partners share' : ''}.`, tone: 'caution' }
    : terms.caps && terms.caps.length === 0 ? { id: 'allowance', title: 'Allowance', text: 'The bank states no maximum.', tone: 'good' }
      : allowance ? { id: 'allowance', title: 'Allowance', text: `Fits within ${allowanceText(allowance, c.pointsName)}, with ${formatNumber(Math.max(0, allowance.amount - used - r.pointsUsed))} left after it.`, tone: 'good' }
        : { id: 'allowance', title: 'Allowance', text: 'The bank states no cap for this partner.', tone: 'neutral' })
  const pill = timePill(route.time)
  checks.push({ id: 'time', title: 'Arrives', text: route.time ? `${route.time}, as the bank states it.` : 'The bank states no transfer time.', tone: pill?.tone ?? 'neutral' })
  checks.push({ id: 'fee', title: 'Fee', text: route.fee ? route.fee : 'No fee stated.', tone: 'neutral' })
  if (route.change && route.change.effective > today) {
    const after = termsAt(index, route, route.change.effective)
    checks.push({ id: 'change', title: 'Change ahead', text: after.ratio ? `The rate becomes ${ratioText(after.ratio)} on ${formatDate(route.change.effective)}.` : `A change on ${formatDate(route.change.effective)} does not clearly name this partner.`, tone: 'caution' })
  } else {
    checks.push({ id: 'change', title: 'Change ahead', text: 'No change announced for this route.', tone: 'good' })
  }
  return { checks, miles: r.miles, pointsUsed: r.pointsUsed }
}

const MARK: Record<CheckTone, string> = { good: '✓', neutral: '•', caution: '!', stop: '×' }

/** Run your own transfer through the checks. */
export function PreflightIsland({ initialCard, initialProgramme, buildDate }: { initialCard: string; initialProgramme: string; buildDate: string }) {
  const [card, setCard] = useState(initialCard)
  const [programme, setProgramme] = useState(initialProgramme)
  const [points, setPoints] = useState(EXAMPLE_POINTS)
  const [used, setUsed] = useState(0)
  const today = useToday(buildDate)
  const c = data.card(card)!
  const routes = data.routesForCard(card)
  const result = preflight(data, card, programme, points, used, today)
  const banks = data.banks.map((b) => ({ bank: b, cards: data.cards.filter((x) => x.bank === b.slug && data.routesForCard(x.slug).length > 0) })).filter((g) => g.cards.length)
  const unit = unitWord(data.programme(programme)?.kind ?? 'airline')

  return (
    <div className="pm-g-check">
      <div className="pm-g-check__form">
        <label className="pm-g-select">
          <span className="pm-label">Card</span>
          <select value={card} onChange={(e) => { setCard(e.target.value); const first = data.routesForCard(e.target.value)[0]; if (!data.route(e.target.value, programme) && first) setProgramme(first.programme) }}>
            {banks.map((g) => <optgroup key={g.bank.slug} label={g.bank.name}>{g.cards.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</optgroup>)}
          </select>
        </label>
        <label className="pm-g-select">
          <span className="pm-label">To</span>
          <select value={programme} onChange={(e) => setProgramme(e.target.value)}>
            {routes.map((r) => <option key={r.programme} value={r.programme}>{data.programme(r.programme)?.name ?? r.programme}</option>)}
          </select>
        </label>
      </div>
      <div className="pm-g-check__form">
        <PointsInput value={points} onChange={setPoints} unit={c.pointsName} label="Points to send" presets={DEFAULT_PRESETS.slice(0, 3)} size="md" slider={false} />
        <PointsInput value={used} onChange={setUsed} unit={c.pointsName} label="Already moved this period" presets={[]} size="md" slider={false} />
      </div>
      <ol className="pm-g-list" aria-label="Checks">
        {result.checks.map((k) => (
          <li key={k.id} className="pm-g-item" data-tone={k.tone}>
            <span className="pm-g-item__mark" aria-hidden>{MARK[k.tone]}</span>
            <span className="pm-g-item__title">{k.title}<span className="pm-sr">: {k.tone === 'good' ? 'fine' : k.tone === 'caution' ? 'check this' : k.tone === 'stop' ? 'stops the transfer' : 'note'}</span></span>
            <span className="pm-g-item__text">{k.text}</span>
          </li>
        ))}
      </ol>
      <p className="pm-g-arrive" data-surface="night">
        <span className="pm-label">What arrives</span>
        <span className="pm-g-arrive__big"><NumberRoll value={result.miles} srSuffix={unit} /></span>
        <span>{unit} in {data.programme(programme)?.name}, from {formatNumber(result.pointsUsed)} {c.pointsName}</span>
      </p>
      <LiveRegion text={`${formatNumber(result.miles)} ${unit} arrive. ${result.checks.filter((k) => k.tone === 'stop' || k.tone === 'caution').map((k) => k.title).join(', ') || 'Every check passes'}.`} />
    </div>
  )
}
