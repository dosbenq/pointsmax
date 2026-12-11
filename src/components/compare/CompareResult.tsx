'use client'

import Link from 'next/link'
import { useState, type CSSProperties, type MouseEvent } from 'react'
import { formatDate, formatNumber, ratioText } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { CardPic } from '@/components/ui/CardPic'
import { Emblem } from '@/components/ui/Emblem'
import { LiveRegion } from '@/components/ui/live-region'
import { StatusMark } from '@/components/ui/StatusMark'
import { PointsField } from '@/components/wallet/PointsField'
import type { CompareEntry } from './entry'
import { EXAMPLE_SPEND, headToHead, rupees, type DiffRow, type HeadToHead } from './head-to-head'
import { compareCards, contenders, listNames, matchUps, MAX_CARDS, rivals, searchFor, type Cell as TableCell, type Comparison, type Row } from './model'

const short = (slug: string) => data.card(slug)?.shortName ?? slug

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

function RowMark({ row }: { row: DiffRow }) {
  if (row.unlike) return <span className="pm-tag cx-row__same">Not like for like</span>
  if (row.mark.same) return <span className="pm-tag cx-row__same">The same</span>
  return null
}

/** One section of rows: an ARIA table, so each figure is read with its card. The pinned strip above is the visual header. */
function Rows({ id, rows, cards, big = false }: { id: string; rows: DiffRow[]; cards: string[]; big?: boolean }) {
  return (
    <div role="table" aria-labelledby={id} className={`cx-rows${big ? ' cx-rows--big' : ''}`}>
      <div role="rowgroup" className="pm-sr">
        <div role="row">
          <span role="columnheader">Measure</span>
          {cards.map((c) => <span role="columnheader" key={c}>{short(c)}</span>)}
        </div>
      </div>
      <div role="rowgroup">
        {rows.map((r) => (
          <div role="row" className="cx-row" key={r.key} data-key={r.key}>
            <div role="rowheader" className="cx-row__head">
              <span className="cx-row__label">{r.label}</span>
              {r.hint ? <span className="cx-row__hint">{r.hint}</span> : null}
              <RowMark row={r} />
            </div>
            {r.cells.map((cell, i) => {
              const best = !r.unlike && r.mark.best.includes(i)
              return (
                <div role="cell" className="cx-cell" key={cards[i]} {...(best ? { 'data-best': '' } : {})}>
                  <span className="cx-cell__main">
                    {best ? <span className="cx-win" aria-hidden>✓</span> : null}
                    <span className="pm-num">{cell.text}</span>
                    {best ? <span className="pm-sr"> ({r.better ?? 'better'})</span> : null}
                  </span>
                  {cell.bar !== undefined && cell.bar !== null ? (
                    <span className="cx-bar" aria-hidden><span className="cx-bar__fill" style={{ '--w': `${Math.max(0, Math.min(5, cell.bar)) * 20}%` } as CSSProperties} /></span>
                  ) : null}
                  {cell.sub ? <span className="cx-cell__sub">{cell.sub}</span> : null}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Where the points go
// ---------------------------------------------------------------------------

function CellBody({ cell, row, when }: { cell: TableCell; row: Row; when: string }) {
  if (cell.status === 'no-route') return <span className="pm-muted">Not reached</span>
  if (cell.status === 'unconfirmed') return <span className="cx-quiet"><StatusMark tier="unconfirmed" /> No figures: we could not confirm this route.</span>
  if (cell.status === 'unclear') return <span className="cx-quiet">No rate stated from {formatDate(when)}.</span>
  return (
    <>
      <span className="cx-rateline">
        <span className="pm-num cx-rate">{ratioText(cell.ratio!)}</span>
        {row.better === cell.card ? <span className="cx-mark">Better rate</span> : row.only === cell.card ? <span className="cx-mark">Only this card</span> : null}
      </span>
      {cell.limit ? <span className="cx-limit">Limit: {cell.limit}</span> : null}
    </>
  )
}

type Filter = 'all' | 'shared' | `only:${string}`

function ProgrammeTable({ c, when }: { c: Comparison; when: string }) {
  const [filter, setFilter] = useState<Filter>('all')
  const filters: { id: Filter; label: string; n: number }[] = [
    { id: 'all', label: 'All', n: c.rows.length },
    { id: 'shared', label: c.cards.length === 2 ? 'Both reach' : 'All reach', n: c.shared.length },
    ...c.sides.map((s) => ({ id: `only:${s.card}` as Filter, label: `Only ${short(s.card)}`, n: s.only.length })),
  ]
  const rows = c.rows.filter((r) => filter === 'all' || (filter === 'shared' ? c.shared.includes(r.programme.slug) : r.only === filter.slice(5)))
  return (
    <div className="cx-programmes">
      <div className="pm-chips cx-filter" role="group" aria-label="Show">
        {filters.map((f) => (
          <button key={f.id} type="button" className="pm-chip" aria-pressed={filter === f.id} disabled={f.n === 0} onClick={() => setFilter(f.id)}>
            {f.label} <span className="pm-chip__n">{formatNumber(f.n)}</span>
          </button>
        ))}
      </div>
      <table className="pm-table cx-table">
        <caption className="pm-sr">Each programme with each card’s rate and its limit</caption>
        <thead>
          <tr>
            <th scope="col">Programme</th>
            {c.cards.map((card) => <th key={card} scope="col">{short(card)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.programme.slug}>
              <td data-head="">
                <Link href={`/programs/${r.programme.slug}`} className="cx-prog">
                  <Emblem slug={r.programme.slug} size={28} />
                  <span>
                    <span className="cx-prog__name">{r.programme.name}</span>
                    <span className="cx-prog__group">{r.group}</span>
                  </span>
                </Link>
              </td>
              {r.cells.map((cell) => (
                <td key={cell.card} data-label={short(cell.card)} {...(r.better === cell.card || r.only === cell.card ? { 'data-better': '' } : {})}>
                  <CellBody cell={cell} row={r} when={when} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function WhereTheyGo({ h, when }: { h: HeadToHead; when: string }) {
  const [open, setOpen] = useState(false)
  const cards = h.sides.map((s) => s.card.slug)
  const c = compareCards(data, cards, {}, when)
  const prog = (slug: string) => data.programme(slug)?.shortName ?? slug
  const lines: string[] = []
  for (const s of c.sides) if (s.only.length) lines.push(`Only ${short(s.card)} reaches ${listNames(s.only.map(prog), 4)}.`)
  return (
    <section className="cx-section" aria-labelledby="cx-reach-h">
      <h2 id="cx-reach-h" className="pm-h2">Where the points go</h2>
      <Rows id="cx-reach-h" rows={h.reach} cards={cards} />
      <ul className="cx-lines">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
      <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm cx-more" aria-expanded={open} aria-controls="cx-programmes" onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide the programmes' : `Every programme, card by card (${formatNumber(c.rows.length)})`}
      </button>
      <div id="cx-programmes" hidden={!open}>{open ? <ProgrammeTable c={c} when={when} /> : null}</div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// The result
// ---------------------------------------------------------------------------

function pickHandler(go: () => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    go()
  }
}

/** Two or three cards face to face: the verdict, a year at one spend, the differences, then where the points go. */
export function CompareResult({ cards, entries, spend, when, onSpend, onRemove, onAdd, onPick }: {
  cards: string[]
  entries: Record<string, CompareEntry>
  /** The spend in the URL, or null for the example. */
  spend: number | null
  when: string
  onSpend: (n: number | null) => void
  onRemove: (slug: string) => void
  onAdd: () => void
  onPick: (cards: string[]) => void
}) {
  const [typed, setTyped] = useState<number | null>(spend ?? EXAMPLE_SPEND)
  const monthly = typed && typed > 0 ? typed : EXAMPLE_SPEND
  const h = headToHead(data, cards, entries, monthly, when)
  const n = h.sides.length
  const example = monthly === EXAMPLE_SPEND && (typed === null || typed === EXAMPLE_SPEND)
  const list = contenders(data, entries)
  const more = [
    ...(n === 2 ? rivals(list, cards[0], 1, cards).map((r) => [cards[0], r]) : []),
    ...(n === 2 ? rivals(list, cards[1], 1, cards).map((r) => [cards[1], r]) : []),
    ...matchUps(list),
  ].filter((p, i, all) => p.join() !== [...cards].join() && p.slice().reverse().join() !== cards.join() && all.findIndex((q) => q.join() === p.join()) === i).slice(0, 4)

  const union = compareCards(data, cards, {}, when)
  const widest = [...union.sides].sort((a, b) => b.reached.length - a.reached.length)[0]
  const adds = union.union.length - (widest?.reached.length ?? 0)
  const hold = adds > 0 ? `you want every programme either one reaches: ${formatNumber(union.union.length)} in all, ${formatNumber(adds)} more than ${short(widest.card)} alone.`.replace('either one', n === 2 ? 'either one' : 'any of them') : null

  return (
    <div className="cx-result" style={{ '--n': n } as CSSProperties}>
      {/* The cards, face to face. */}
      <ul className="cx-face" data-count={n}>
        {h.sides.map((s, i) => (
          <li key={s.card.slug} className="cx-face__card">
            <Link href={`/cards/${s.card.slug}`} className="cx-face__pic pm-grow" tabIndex={-1} aria-hidden data-side={i}>
              <CardPic card={s.card} priority />
            </Link>
            {i < n - 1 ? <span className="cx-vs cx-face__vs" aria-hidden>vs</span> : null}
            <div className="cx-face__text">
              <Link href={`/cards/${s.card.slug}`} className="cx-name">{s.card.name}</Link>
              <span className="cx-face__meta">{data.bank(s.card.bank)?.name ?? s.card.bank}{s.card.availability === 'closed' ? ' · Closed to new applicants' : s.card.availability === 'invitation' ? ' · By invitation' : ''}</span>
              <button type="button" className="pm-textbtn cx-face__remove" onClick={() => onRemove(s.card.slug)} aria-label={`Remove ${s.card.name}`}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
      {n < MAX_CARDS ? (
        <p className="cx-face__add"><button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={onAdd}><span aria-hidden className="cx-plus">+</span> Add a third card</button></p>
      ) : null}

      {/* The verdict first. */}
      <section className="cx-verdict" aria-labelledby="cx-verdict-h">
        <p className="pm-eyebrow">The verdict{example ? ' at Rs 1 lakh a month' : ` at ${rupees(monthly)} a month`}</p>
        <h2 id="cx-verdict-h" className="cx-verdict__head">{h.verdict.headline}</h2>
        {h.verdict.sentences.map((s) => <p key={s} className="cx-verdict__line">{s}</p>)}
        <div className="cx-spend">
          <label htmlFor="cx-spend" className="pm-fieldlabel">Your spend a month, in rupees</label>
          <PointsField
            id="cx-spend"
            className="pm-input--num cx-spend__field"
            value={typed}
            onChange={(v) => {
              setTyped(v)
              onSpend(v && v !== EXAMPLE_SPEND ? v : null)
            }}
            placeholder="1,00,000"
            aria-describedby="cx-spend-note"
          />
          <p id="cx-spend-note" className="cx-spend__note">{example ? 'Rs 1 lakh a month is an example. Type your own: the verdict and every figure below follow it.' : 'Ordinary spend at each card’s base rate, with the milestones it reaches.'}</p>
        </div>
        <LiveRegion text={`${h.verdict.headline}. ${h.verdict.sentences[0] ?? ''}`} />
      </section>

      {h.choose.some((c) => c.length) ? (
        <section className="cx-section cx-choose" aria-labelledby="cx-choose-h">
          <h2 id="cx-choose-h" className="pm-sr">Which card for whom</h2>
          <ul className="cx-choose__cols" data-count={n}>
            {h.sides.map((s, i) => (
              <li key={s.card.slug} className="cx-choose__col">
                <p className="cx-choose__head"><span className="cx-choose__pic" aria-hidden><CardPic card={s.card} /></span>Choose {s.card.shortName} if</p>
                {h.choose[i].length ? (
                  <ul className="cx-choose__list">{h.choose[i].map((t) => <li key={t}>{t.charAt(0).toUpperCase() + t.slice(1)}.</li>)}</ul>
                ) : <p className="cx-choose__none">It is not better on anything we compare here.</p>}
              </li>
            ))}
          </ul>
          {hold ? <p className="cx-choose__both"><strong>Hold {n === 2 ? 'both' : `all ${n}`} if</strong> {hold}</p> : null}
        </section>
      ) : null}

      {/* Everything below scrolls under the pinned cards. */}
      <div className="cx-board">
        <div className="cx-pin" aria-hidden>
          <span className="cx-pin__label">{example ? 'At Rs 1 lakh a month' : `At ${rupees(monthly)} a month`}</span>
          {h.sides.map((s) => (
            <span key={s.card.slug} className="cx-pin__card">
              <span className="cx-pin__pic"><CardPic card={s.card} /></span>
              <span className="cx-pin__name">{s.card.shortName}</span>
            </span>
          ))}
        </div>

        <section className="cx-section" aria-labelledby="cx-year-h">
          <h2 id="cx-year-h" className="pm-h2">A year on each card</h2>
          <Rows id="cx-year-h" rows={h.year} cards={cards} big />
        </section>

        <section className="cx-section" aria-labelledby="cx-rating-h">
          <h2 id="cx-rating-h" className="pm-h2">Our rating</h2>
          <p className="cx-hint">How well each card turns spend into airline miles and hotel points. <Link href="/how-we-check" className="pm-link">How we rate</Link></p>
          <Rows id="cx-rating-h" rows={h.rating} cards={cards} />
        </section>

        <section className="cx-section" aria-labelledby="cx-diff-h">
          <h2 id="cx-diff-h" className="pm-h2">How they differ</h2>
          <Rows id="cx-diff-h" rows={h.rows} cards={cards} />
        </section>

        <WhereTheyGo h={h} when={when} />
      </div>

      {more.length ? (
        <section className="cx-section" aria-labelledby="cx-more-h">
          <h2 id="cx-more-h" className="pm-h2">Other match-ups</h2>
          <ul className="cx-others">
            {more.map((p) => (
              <li key={p.join()}>
                <Link href={`/compare${searchFor(p)}`} className="cx-other pm-grow" onClick={pickHandler(() => onPick(p))}>
                  <span className="cx-other__pics" aria-hidden>
                    <span className="cx-other__pic"><CardPic card={data.card(p[0])!} /></span>
                    <span className="cx-other__pic"><CardPic card={data.card(p[1])!} /></span>
                  </span>
                  <span className="cx-other__name">{short(p[0])} <span className="cx-match__vs">vs</span> {short(p[1])}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
