'use client'

import { useState } from 'react'
import { allocate, changeDates, reachTarget, transfer, type When } from '@/lib/guide/calc'
import { formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { addCardWithUndo } from '@/lib/guide/store/actions'
import { BoardingPass, PassField } from '@/components/ui/BoardingPass'
import { CapMeter } from '@/components/ui/CapMeter'
import { CardDeck } from '@/components/ui/CardDeck'
import { CardObject } from '@/components/ui/CardObject'
import { CardPicker } from '@/components/ui/CardPicker'
import { CardStack } from '@/components/ui/CardStack'
import { Chip } from '@/components/ui/charts'
import { FlightPath, useFlight } from '@/components/ui/FlightPath'
import { LiveRegion } from '@/components/ui/live-region'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { PointsInput } from '@/components/ui/PointsInput'
import { InlineNumber, InlineSelect, SentenceForm } from '@/components/ui/Sentence'
import { Sheet } from '@/components/ui/Sheet'
import { StatusMark } from '@/components/ui/StatusMark'
import { showToast } from '@/components/ui/Toast'
import { WhenSwitch } from '@/components/ui/WhenSwitch'

const FAN = ['hdfc-infinia', 'axis-atlas', 'amex-india-platinum-charge', 'sbi-card-miles-elite', 'kotak-air-plus', 'axis-magnus', 'hdfc-regalia-gold']
const fanCards = FAN.map((s) => data.card(s)).filter((c) => c !== undefined)

/** The instrument in miniature: deck, points, date, the roll, the path, the pass and the meter, all from the engine. */
export function InstrumentDemo() {
  const [card, setCard] = useState('axis-atlas')
  const [points, setPoints] = useState(EXAMPLE_POINTS)
  const [when, setWhen] = useState<When>('today')
  const flight = useFlight()
  const c = data.card(card)
  if (!c) return null
  const routes = data.routesForCard(card)
  const results = routes.map((r) => transfer(data, card, r.programme, points, when)).filter((r) => r.status === 'ok').sort((a, b) => Number(a.route?.kind === 'hotel') - Number(b.route?.kind === 'hotel') || b.miles - a.miles || Number(a.tier !== 'confirmed') - Number(b.tier !== 'confirmed'))
  const top = results[0]
  const prog = top ? data.programme(top.programme) : undefined
  const allowance = top?.allowances[0]
  const dates = changeDates(data, [card])
  const choose = (slug: string) => {
    setCard(slug)
    setWhen('today')
    flight.play()
  }
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="grid content-start gap-8">
        <CardDeck cards={fanCards} value={card} onChange={choose} label="Choose a card" size="md" />
        <PointsInput value={points} onChange={(v) => { setPoints(v); flight.play() }} unit={c.pointsName} label="Points on the card" hint="An example balance; type your own." />
        <WhenSwitch dates={dates} value={when} onChange={(w) => { setWhen(w); flight.play() }} label="Rates" />
      </div>
      <div className="grid content-start gap-6">
        {top && prog ? (
          <>
            <FlightPath tone="night" run={flight.run} from={<CardObject card={c} size="sm" tilt={false} />} to={<span className="pm-label">{prog.shortName}</span>} label={top.ratio ? ratioText(top.ratio) : undefined} />
            <BoardingPass
              tone="night"
              barcode={`${card}>${top.programme}`}
              header={<><span className="pm-label">Best destination</span><StatusMark tier={top.tier} /></>}
              stub={
                <PassField label={`${unitWord(prog.kind)} that arrive`}>
                  <span className="pm-num text-num-lg"><NumberRoll value={top.miles} minChars={8} srSuffix={unitWord(prog.kind, top.miles)} /></span>
                </PassField>
              }
            >
              <p className="font-display text-g-h3">{c.name} <span aria-hidden className="text-fg-muted">→</span> {prog.name}</p>
              <p className="mt-2 text-[0.875rem] text-fg-soft">{formatNumber(top.pointsUsed)} of {formatNumber(points)} {c.pointsName} move{top.limits.some((l) => l.kind === 'allowance') ? ', the most the cap allows' : ''}.</p>
              <LiveRegion text={`${formatNumber(top.miles)} ${unitWord(prog.kind, top.miles)} arrive in ${prog.name}`} />
            </BoardingPass>
            {allowance ? <CapMeter allowance={allowance.allowance} pointsName={c.pointsName} segments={[{ id: 'this', label: `To ${prog.shortName}`, amount: allowance.uses, current: true }]} asked={points} /> : null}
          </>
        ) : <p className="text-fg-soft">No numbered route for this card.</p>}
        <ul className="grid gap-2 text-[0.875rem]">
          <p className="pm-label">The same figure as a departures board</p>
        {top ? <NumberRoll value={top.miles} skin="flip" flip={{ size: 26, tone: 'night', length: 9 }} srSuffix="miles" /> : null}
        {results.slice(1, 5).map((r) => (
            <li key={r.programme} className="flex items-center justify-between gap-4 border-t border-rule pt-2">
              <span>{data.programme(r.programme)?.name} <StatusMark tier={r.tier} compact /></span>
              <span className="pm-tabular"><NumberRoll value={r.miles} /></span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Two partners drawing on one allowance: Atlas, Group A. */
export function SharedAllowanceDemo() {
  const [a, setA] = useState(20_000)
  const [b, setB] = useState(15_000)
  const { results } = allocate(data, 'axis-atlas', [{ programme: 'air-canada-aeroplan', points: a }, { programme: 'singapore-krisflyer', points: b }])
  const [ra, rb] = results
  const allowance = ra.allowances[0]?.allowance
  if (!allowance) return null
  return (
    <div className="grid gap-5">
      <CapMeter
        allowance={allowance}
        pointsName="EDGE Miles"
        segments={[{ id: 'ac', label: 'Aeroplan', amount: ra.pointsUsed }, { id: 'sq', label: 'KrisFlyer', amount: rb.pointsUsed, current: true }]}
        asked={b}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-[0.8125rem]">Send to Aeroplan: <strong className="pm-tabular">{formatNumber(a)}</strong>
          <input type="range" min={0} max={40_000} step={1000} value={a} onChange={(e) => setA(Number(e.target.value))} />
          <span className="text-fg-muted">{formatNumber(ra.miles)} miles arrive</span>
        </label>
        <label className="grid gap-1 text-[0.8125rem]">Send to KrisFlyer: <strong className="pm-tabular">{formatNumber(b)}</strong>
          <input type="range" min={0} max={40_000} step={1000} value={b} onChange={(e) => setB(Number(e.target.value))} />
          <span className="text-fg-muted">{formatNumber(rb.pointsUsed)} move, {formatNumber(rb.miles)} miles arrive</span>
        </label>
      </div>
    </div>
  )
}

export function StackDemo() {
  const [order, setOrder] = useState(['hdfc-infinia', 'axis-atlas', 'amex-india-platinum-charge', 'sbi-card-miles-elite'])
  const [selected, setSelected] = useState<string | null>(null)
  const [flipped, setFlipped] = useState<string[]>([])
  const cards = order.map((s) => data.card(s)).filter((c) => c !== undefined)
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <CardStack
        cards={cards}
        label="Example wallet"
        selected={selected}
        onSelect={setSelected}
        flipped={flipped}
        back={(c) => <span className="text-[6cqw] font-semibold">{c.pointsName}</span>}
        onReorder={(from, to) => setOrder((o) => {
          const next = [...o]
          const [m] = next.splice(from, 1)
          next.splice(to, 0, m)
          return next
        })}
      />
      <div className="grid content-start gap-3 text-[0.875rem] text-fg-soft">
        <p>Selected: <strong className="text-fg">{selected ? data.card(selected)?.name : 'none'}</strong></p>
        <Chip as="button" pressed={selected !== null && flipped.includes(selected)} disabled={!selected} onClick={() => selected && setFlipped((f) => (f.includes(selected) ? f.filter((x) => x !== selected) : [...f, selected]))}>Flip the selected card</Chip>
        <p>Order: {order.join(', ')}</p>
      </div>
    </div>
  )
}

export function PickerDemo() {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>(['axis-atlas'])
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-12 items-center rounded-full bg-fg px-6 text-[0.9375rem] font-semibold text-bg">Open the card picker</button>
        <button type="button" className="pm-chip" onClick={() => addCardWithUndo('kotak-air-plus', 'Kotak Air+')}>Add Kotak Air+ to wallet (toast with Undo)</button>
        <button type="button" className="pm-chip" onClick={() => showToast({ text: 'A plain toast.' })}>Plain toast</button>
      </div>
      <p className="text-[0.875rem] text-fg-soft">Picked: {picked.map((s) => data.card(s)?.name).join(', ') || 'none'}</p>
      <Sheet open={open} onClose={() => setOpen(false)} title="Choose cards">
        <CardPicker cards={data.cards} banks={data.banks} selected={picked} onPick={(s) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]))} meta={(c) => `${data.routesForCard(c.slug).length} programmes`} />
      </Sheet>
    </div>
  )
}

export function SentenceDemo() {
  const [points, setPoints] = useState(EXAMPLE_POINTS)
  const [card, setCard] = useState('axis-atlas')
  const [programme, setProgramme] = useState('singapore-krisflyer')
  const [when, setWhen] = useState<When>('today')
  const c = data.card(card)
  const reach = data.routesForCard(card).map((r) => r.programme)
  const prog = reach.includes(programme) ? programme : reach[0]
  const r = prog ? transfer(data, card, prog, points, when) : null
  const dates = changeDates(data, [card])
  const best = prog ? reachTarget(data, prog, r?.miles ?? 0, when).find((n) => n.best) : null
  return (
    <div>
      <SentenceForm label="Transfer question">
        I have <InlineNumber label="Points" value={points} onChange={setPoints} /> {c?.pointsName} on my{' '}
        <InlineSelect label="Card" value={card} onChange={setCard} options={data.cards.map((x) => ({ value: x.slug, label: x.name, group: data.bank(x.bank)?.name }))} /> and want them in{' '}
        <InlineSelect label="Programme" value={prog ?? ''} onChange={setProgramme} options={reach.map((p) => ({ value: p, label: data.programme(p)?.name ?? p }))} />{' '}
        <InlineSelect label="When" value={when} onChange={setWhen} options={[{ value: 'today', label: 'today' }, ...dates.map((d) => ({ value: d, label: `from ${d}` }))]} />.
      </SentenceForm>
      {r ? (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-[0.9375rem] text-fg-soft">
          <Chip tone="accent">✓ {c?.name}</Chip><Chip>✓ {formatNumber(r.pointsUsed)} move</Chip>
          {r.status === 'ok' ? <span><strong className="pm-num text-num-sm text-fg"><NumberRoll value={r.miles} /></strong> arrive.</span> : <span>No number: {r.status}.</span>}
          {best && best.card !== card ? <span className="text-fg-muted">Fewest points for this: {data.card(best.card)?.name}.</span> : null}
        </p>
      ) : null}
    </div>
  )
}

export function DeckDemo({ size }: { size: 'sm' | 'md' }) {
  const [card, setCard] = useState('hdfc-infinia')
  return (
    <div>
      <CardDeck cards={fanCards.slice(0, 5)} value={card} onChange={setCard} label="Choose a card" size={size} />
      <p className="mt-3 text-center text-[0.875rem] text-fg-soft">Chosen: <strong className="text-fg">{data.card(card)?.name}</strong></p>
    </div>
  )
}
