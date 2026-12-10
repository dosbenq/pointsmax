'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { changeDates, type When } from '@/lib/guide/calc'
import { formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { getWalletStore, useHydrated, useWallet } from '@/lib/guide/store/wallet-store'
import { showToast } from '../ui/Toast'
import { CardObject } from '../ui/CardObject'
import { CardPicker } from '../ui/CardPicker'
import { LiveRegion } from '../ui/live-region'
import { PointsInput } from '../ui/PointsInput'
import { Sheet } from '../ui/Sheet'
import { StatusMark } from '../ui/StatusMark'
import { WhenSwitch } from '../ui/WhenSwitch'
import { WinPill } from '../ui/compare'
import { ProgrammeMark } from '../guide/art/emblems/ProgrammeMark'
import { groupId, groupTitle, roomText } from '../programs/facts'
import { compareCards, MAX_SIDES, SIDES, type Cell, type Side, type StartingPair } from './facts'
import { Venn } from './Venn'
import '../programs/programs.css'
import './compare.css'
import { SectionHead } from '@/components/ui/editorial'
import { TransitionLink } from '@/components/ui/view-transitions'

const BALANCE_PRESETS = [25_000, 50_000, 1_00_000, 2_00_000, 5_00_000]

function readUrl(): { cards: string[] | null; points: number | null } {
  const q = new URLSearchParams(window.location.search)
  const cards = (q.get('cards') ?? '').split(',').map((s) => s.trim()).filter((s) => data.card(s))
  const pts = Number(q.get('points'))
  return { cards: cards.length ? [...new Set(cards)].slice(0, MAX_SIDES) : null, points: Number.isFinite(pts) && pts > 0 ? Math.floor(pts) : null }
}

const sideStyle = (s: Side) => ({ '--side': `var(--pm-side-${s})` }) as CSSProperties

/**
 * Two or three cards side by side. Each side keeps one colour down the whole
 * page; a sticky line-up strip names them; one balance drives every side;
 * the summary sentences and the table are built from the same comparison,
 * so they cannot disagree. State lives in the URL (?cards=a,b&points=).
 */
export function CompareTool({ example, pairs, defaultPoints }: { example: string[]; pairs: StartingPair[]; defaultPoints: number }) {
  const hydrated = useHydrated()
  const url = hydrated ? readUrl() : { cards: null, points: null }
  const [typedCards, setTypedCards] = useState<string[] | null>(null)
  const [typedPoints, setTypedPoints] = useState<number | null>(null)
  const [when, setWhen] = useState<When>('today')
  const [picking, setPicking] = useState<number | null>(null)
  const cards = typedCards ?? url.cards ?? example
  const balance = typedPoints ?? url.points ?? defaultPoints
  const isExample = typedCards === null && url.cards === null
  const { state } = useWallet()

  useEffect(() => {
    if (typedCards === null && typedPoints === null) return
    // Commas kept readable in the shared link: ?cards=a,b&points=50000
    const query = `?cards=${cards.join(',')}${balance !== defaultPoints ? `&points=${balance}` : ''}`
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query}`)
  }, [cards, balance, typedCards, typedPoints, defaultPoints])

  useEffect(() => {
    if (hydrated) delete document.documentElement.dataset.comparePending
  }, [hydrated])

  const dates = useMemo(() => changeDates(data, cards), [cards])
  const effectiveWhen = when !== 'today' && !dates.includes(when) ? 'today' : when
  const c = useMemo(() => compareCards(data, cards, balance, effectiveWhen), [cards, balance, effectiveWhen])
  const sides = c.cards.map((card, i) => ({ side: SIDES[i], card: data.card(card)! }))
  const names = sides.map((s) => s.card.name)

  const setCard = (i: number, slug: string) => {
    const next = [...cards]
    const at = next.indexOf(slug)
    if (at !== -1 && at !== i) next[at] = next[i]
    next[i] = slug
    setTypedCards(next.filter(Boolean).slice(0, MAX_SIDES))
    setPicking(null)
  }
  const removeCard = (i: number) => setTypedCards(cards.filter((_, k) => k !== i))
  const addBoth = () => {
    const store = getWalletStore()
    const before = store.getState()
    const added = c.cards.filter((x) => !before.cards.some((w) => w.card === x))
    for (const x of added) store.addCard(x)
    showToast({
      text: added.length ? `${added.length === c.cards.length ? (c.cards.length === 2 ? 'Both cards' : 'All three cards') : `${formatNumber(added.length)} ${added.length === 1 ? 'card' : 'cards'}`} added to your wallet.` : 'These cards are already in your wallet.',
      action: added.length ? { label: 'Undo', onClick: () => store.set(before) } : undefined,
      link: { label: 'Open wallet', href: '/wallet' },
    })
  }
  const inWallet = hydrated && c.cards.every((x) => state.cards.some((w) => w.card === x))
  const announce = c.summary[0] ?? ''

  return (
    <div className="cx">
      <section data-surface="night" className="cx-top" aria-label="Choose cards">
        <div className="cx-wrap">
          <ol className="cx-slots" data-count={sides.length}>
            {sides.map(({ side, card }, i) => (
              <li key={card.slug} className="cx-slot" style={sideStyle(side)} id={`side-${side}`}>
                <span className="cx-slot__tag">Card {side.toUpperCase()}</span>
                <button type="button" className="cx-slot__card pm-co-host" onClick={() => setPicking(i)} aria-label={`Change card ${side.toUpperCase()}: ${card.name}`}>
                  <CardObject card={card} size="fill" tilt={false} transitionName />
                </button>
                <p className="cx-slot__name"><TransitionLink href={`/cards/${card.slug}`}>{card.name}</TransitionLink></p>
                <p className="cx-slot__meta">{data.bank(card.bank)?.name} · {card.pointsName}</p>
                <div className="cx-slot__actions">
                  <button type="button" onClick={() => setPicking(i)}>Change</button>
                  {sides.length > 2 ? <button type="button" onClick={() => removeCard(i)}>Remove</button> : null}
                </div>
              </li>
            ))}
            {sides.length < MAX_SIDES ? (
              <li className="cx-slot cx-slot--add" style={sideStyle(SIDES[sides.length])}>
                <span className="cx-slot__tag">Card {SIDES[sides.length].toUpperCase()}</span>
                <button type="button" className="cx-slot__empty" onClick={() => setPicking(sides.length)}>
                  <span aria-hidden>+</span>
                  {sides.length < 2 ? 'Add a card' : 'Add a third card'}
                </button>
              </li>
            ) : null}
          </ol>

          <div className="cx-controls">
            <PointsInput value={balance} onChange={(v) => setTypedPoints(Math.max(0, v))} unit="points on each card" label="Points on each card" presets={BALANCE_PRESETS} slider={false} size="md" hint={typedPoints === null && url.points === null ? 'An example balance. The cards earn different points, so this compares like with like only in count.' : undefined} />
            {dates.length ? (
              <div className="cx-controls__when">
                <p className="pm-label">Rates</p>
                <WhenSwitch dates={dates} value={effectiveWhen} onChange={setWhen} label="Rates today or after an announced change" />
              </div>
            ) : null}
          </div>

          <div className="cx-pairs">
            <p className="pm-label">{isExample ? 'An example pair. Change either card, or start from one of these' : 'Good places to start'}</p>
            <ul>
              {pairs.map((p) => (
                <li key={p.cards.join()}>
                  <button type="button" className="cx-pair pm-co-host" onClick={() => setTypedCards([...p.cards])} aria-label={`Compare ${data.card(p.cards[0])?.name} and ${data.card(p.cards[1])?.name}. ${p.reason}`}>
                    <span className="cx-pair__cards" aria-hidden>
                      <CardObject card={data.card(p.cards[0])!} size="xs" tilt={false} shadow={false} />
                      <i>vs</i>
                      <CardObject card={data.card(p.cards[1])!} size="xs" tilt={false} shadow={false} />
                    </span>
                    <span className="cx-pair__text">
                      <span className="cx-pair__names">{data.card(p.cards[0])?.name} and {data.card(p.cards[1])?.name}</span>
                      <span className="cx-pair__why">{p.reason}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <nav className="cx-strip" aria-label="Cards being compared">
        <div className="cx-wrap cx-strip__inner">
          <ol>
            {sides.map(({ side, card }) => (
              <li key={card.slug} style={sideStyle(side)}>
                <a href={`#side-${side}`} className="cx-strip__item">
                  <span className="cx-strip__dot" aria-hidden>{side.toUpperCase()}</span>
                  <CardObject card={card} size="xs" tilt={false} shadow={false} />
                  <span className="cx-strip__name">{card.name}</span>
                </a>
              </li>
            ))}
          </ol>
          <p className="cx-strip__bal"><span className="pm-num">{formatNumber(balance)}</span> points each{effectiveWhen !== 'today' ? `, from ${formatDate(effectiveWhen)}` : ''}</p>
        </div>
      </nav>

      <section data-surface="paper" className="cx-read" aria-labelledby="cx-read-title">
        <div className="cx-wrap cx-read__grid">
          <div>
            <p className="pm-eyebrow">The short answer</p>
            <h2 id="cx-read-title" className="pm-sr">The short answer</h2>
            <ul className="cx-summary">
              {c.summary.map((s) => <li key={s}>{s}</li>)}
            </ul>
            <LiveRegion text={announce} />
          </div>
          <div className="cx-overlap" role="group" aria-label="Reach overlap">
            <Venn sides={sides.map((s) => s.side)} names={names} regions={c.regions} />
            <ul className="cx-legend">
              {sides.map(({ side, card }) => (
                <li key={side} style={sideStyle(side)}><span aria-hidden className="cx-legend__dot" />{card.name}<span className="cx-legend__n">{formatNumber(c.sides.find((x) => x.side === side)?.reached.length ?? 0)}</span></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="cx-wrap">
          <div className="cx-together">
            <div>
              <p className="pm-label">What {sides.length === 2 ? 'the pair covers' : 'the three cover'} together</p>
              <p className="cx-together__big"><span className="pm-num">{formatNumber(c.together.reached)}</span> <span>of {formatNumber(data.programmes.length)} programmes</span></p>
              <p className="cx-together__sub">{formatNumber(c.together.airlines)} airlines and {formatNumber(c.together.hotels)} hotels{c.together.unstated ? `; ${formatNumber(c.together.unstated)} with rates not yet stated from ${formatDate(c.when)}` : ', each with a rate we can put a number on'}.</p>
            </div>
            <ul className="cx-together__groups">
              {c.together.byGroup.map((g) => (
                <li key={g.group}>
                  <span className="cx-together__g">{groupTitle(g.group)}</span>
                  <span className="cx-bar" aria-hidden><span style={{ transform: `scaleX(${g.total ? g.reached / g.total : 0})` }} /></span>
                  <span className="cx-together__n pm-num">{formatNumber(g.reached)} of {formatNumber(g.total)}</span>
                </li>
              ))}
            </ul>
            <div className="cx-together__act">
              <button type="button" className="pm-btn pm-btn--sm" onClick={addBoth} aria-pressed={inWallet}>
                <span aria-hidden>{inWallet ? '✓' : '+'}</span> {inWallet ? 'All in your wallet' : sides.length === 2 ? 'Add both to wallet' : 'Add all three to wallet'}
              </button>
              <Link href="/wallet" className="pp-link">Open wallet</Link>
            </div>
          </div>
        </div>
      </section>

      <section data-surface="paper" className="cx-table-band" aria-labelledby="cx-table-title">
        <div className="cx-wrap">
          <SectionHead id="cx-table-title" eyebrow="Programme by programme" title={<>What {formatNumber(balance)} points become on each card</>} lead="Within every cap. A pill marks the card that lands more, only where they differ; a reported rate never takes it from a confirmed one at the same rate." />
          {c.groups.map((g) => (
            <div key={g.group} className="cx-group" id={`cx-${groupId(g.group)}`}>
              <h3 className="cx-group__title">{groupTitle(g.group)} <span>{formatNumber(g.rows.length)}</span></h3>
              <table className="cx-table" data-count={sides.length}>
                <thead>
                  <tr>
                    <th scope="col">Programme</th>
                    {sides.map(({ side, card }) => <th key={side} scope="col" style={sideStyle(side)}><span className="cx-th"><span className="cx-strip__dot" aria-hidden>{side.toUpperCase()}</span>{card.name}</span></th>)}
                  </tr>
                </thead>
                <tbody>
                  {g.rows.map((r) => (
                    <tr key={r.programme.slug}>
                      <th scope="row">
                        <Link href={`/programs/${r.programme.slug}`} className="cx-prog">
                          <ProgrammeMark slug={r.programme.slug} kind={r.programme.kind} size={28} />
                          <span>{r.programme.shortName}</span>
                        </Link>
                      </th>
                      {r.cells.map((cell) => (
                        <td key={cell.side} style={sideStyle(cell.side)} data-letter={`${cell.side.toUpperCase()} · ${names[SIDES.indexOf(cell.side)]}`} data-win={r.winner === cell.side || r.only === cell.side ? 'true' : undefined}>
                          <CellView cell={cell} kind={r.programme.kind} win={r.winner === cell.side} only={r.only === cell.side} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </section>

      <Sheet open={picking !== null} onClose={() => setPicking(null)} title={picking !== null && cards[picking] ? `Change card ${SIDES[picking].toUpperCase()}` : 'Add a card'}>
        <CardPicker cards={data.cards} banks={data.banks} selected={picking !== null && cards[picking] ? [cards[picking]] : []} onPick={(slug) => picking !== null && setCard(picking, slug)} autoFocus meta={(card) => cards.includes(card.slug) ? 'Already compared' : null} />
      </Sheet>
    </div>
  )
}

function CellView({ cell, kind, win, only }: { cell: Cell; kind: 'airline' | 'hotel'; win: boolean; only: boolean }) {
  if (cell.status === 'no-route') return <span className="cx-none">No route</span>
  if (cell.status === 'unconfirmed') return <span className="cx-none"><StatusMark tier="unconfirmed" /></span>
  if (cell.status === 'unclear') return <span className="cx-none">No number after the change</span>
  return (
    <span className="cx-cell">
      <span className="cx-cell__miles">
        <span className="pm-num">{formatNumber(cell.miles)}</span> <span className="cx-cell__unit">{unitWord(kind, cell.miles)}</span>
      </span>
      <span className="cx-cell__rate">
        {cell.ratio ? <span className="pm-num">{ratioText(cell.ratio)}</span> : null}
        <StatusMark tier={cell.tier} compact />
        {cell.capped ? <span className="cx-cell__cap">cap: {roomText(cell.room, kind)}</span> : null}
      </span>
      {win ? <WinPill side={cell.side} className="cx-cell__pill">Lands more</WinPill> : null}
      {only ? <WinPill side={cell.side} className="cx-cell__pill">Only route</WinPill> : null}
    </span>
  )
}
