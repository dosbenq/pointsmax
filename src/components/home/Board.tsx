'use client'

import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { ClientCard } from '@/lib/guide/calc'
import { allowanceText, formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { ALLIANCE_ACCENTS } from '@/lib/guide/accents'
import { CapMeter } from '@/components/ui/CapMeter'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { StatusMark } from '@/components/ui/StatusMark'
import { Emblem } from './Emblem'
import { GROUP_PREVIEW, type Board as BoardData, type BoardRow } from './instrument-model'

export interface BoardProps {
  board: BoardData
  selected: string | null
  onSelect: (programme: string) => void
  /** Bumped when the card or date changes: the rows arrive again, staggered. */
  arrival: number
}

/** Remembers each row's position and slides it from the old one (FLIP), transform only. */
function useFlip(container: React.RefObject<HTMLElement | null>, key: string) {
  const last = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const el = container.current
    if (!el) return
    const rows = [...el.querySelectorAll<HTMLElement>('[data-flip]')]
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const next = new Map<string, number>()
    for (const r of rows) {
      const id = r.dataset.flip as string
      const top = r.offsetTop
      next.set(id, top)
      const before = last.current.get(id)
      if (!reduce && before !== undefined && before !== top && typeof r.animate === 'function') {
        r.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.2,.7,.2,1)' })
      }
    }
    last.current = next
  }, [container, key])
}

function Row({ row, selected, onSelect, index }: { row: BoardRow; selected: boolean; onSelect: () => void; index: number }) {
  const { programme: p, result } = row
  const unit = unitWord(p.kind, result.miles)
  const sub = !row.numbered
    ? (result.status === 'unclear' ? `Not stated from ${formatDate(result.when)}` : 'Not confirmed')
    : row.capped
      ? `${formatNumber(result.pointsUsed)} of ${formatNumber(result.asked)} move`
      : result.pointsUsed === 0
        ? 'Below the minimum'
        : null
  return (
    <li className="pm-brow" data-flip={p.slug} style={{ '--i': index } as CSSProperties}>
      <button
        type="button"
        className="pm-brow__btn"
        aria-pressed={selected}
        data-numbered={row.numbered ? 'true' : 'false'}
        onClick={onSelect}
        aria-label={`${p.name}: ${row.numbered && result.ratio ? `${formatNumber(result.miles)} ${unit}, rate ${ratioText(result.ratio)}${row.capped ? `, limited by ${row.shared?.label ?? 'a cap'}` : ''}` : sub ?? ''}${result.tier === 'reported' ? ', reported' : ''}`}
      >
        <Emblem slug={p.slug} size={30} className="pm-brow__mark" />
        <span className="pm-brow__name">
          <span className="pm-brow__title">{p.shortName}</span>
          <span className="pm-brow__sub">
            {row.shared ? <span className="pm-brow__tag" data-capped={row.capped ? 'true' : 'false'}>{row.shared.label}</span> : null}
            {sub ? <span>{sub}</span> : null}
            <StatusMark tier={result.tier} compact className="pm-brow__status" />
            {result.tier === 'reported' ? <span aria-hidden className="pm-brow__reported">Reported</span> : null}
          </span>
        </span>
        <span className="pm-brow__rate pm-tabular">{row.numbered && result.ratio ? ratioText(result.ratio) : ''}</span>
        <span className="pm-brow__miles">
          {row.numbered ? (
            <>
              <span className="pm-num"><NumberRoll value={result.miles} minChars={8} align="end" /></span>
              <span className="pm-brow__unit">{unit}</span>
            </>
          ) : (
            <span className="pm-brow__none">No number</span>
          )}
        </span>
        <svg aria-hidden className="pm-brow__chev" viewBox="0 0 12 12"><path d="M4.5 3 7.5 6 4.5 9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
    </li>
  )
}

/**
 * The answer as a departures board: one row per programme, airlines by
 * alliance and then hotels, each with its emblem, rate and what arrives
 * within the caps. Rows are buttons that open the boarding pass. Rows re-rank
 * by sliding (FLIP), numbers roll, and when the card or date changes the rows
 * arrive again top to bottom, once. Every group shows a few rows and the rest
 * behind "Show all", so the board stays a board.
 */
export function Board({ board, selected, onSelect, arrival }: BoardProps) {
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const order = board.groups.map((g) => g.rows.map((r) => r.programme.slug).join(',')).join('|')
  useFlip(list, `${order}|${JSON.stringify(open)}`)

  return (
    <div ref={list} className="pm-board" data-arrival={arrival > 0 ? arrival % 2 : undefined}>
      <div className="pm-board__head" aria-hidden>
        <span>Programme</span>
        <span>Rate</span>
        <span>Arrives</span>
      </div>
      {board.groups.map((g) => {
        const selectedIndex = g.rows.findIndex((r) => r.programme.slug === selected)
        const expanded = open[g.id] || selectedIndex >= GROUP_PREVIEW
        const hidden = Math.max(0, g.rows.length - GROUP_PREVIEW)
        const listId = `pm-board-${g.id.replace(/\W+/g, '-').toLowerCase()}`
        return (
          <section key={g.id} className="pm-bgroup" aria-labelledby={`${listId}-h`} style={{ '--acc': ALLIANCE_ACCENTS[g.id] } as CSSProperties}>
            <h3 id={`${listId}-h`} className="pm-bgroup__title">
              <span aria-hidden className="pm-bgroup__dot" />
              {g.title}
              <span className="pm-bgroup__count">{g.rows.length}</span>
            </h3>
            <ul id={listId} className="pm-bgroup__rows">
              {g.rows.map((r, i) => (
                (expanded || i < GROUP_PREVIEW)
                  ? <Row key={r.programme.slug} row={r} index={i} selected={r.programme.slug === selected} onSelect={() => onSelect(r.programme.slug)} />
                  : null
              ))}
            </ul>
            {hidden > 0 && selectedIndex < GROUP_PREVIEW ? (
              <button type="button" className="pm-bgroup__more" aria-expanded={expanded} aria-controls={listId} onClick={() => setOpen((o) => ({ ...o, [g.id]: !expanded }))}>
                {expanded ? 'Show fewer' : `Show ${formatNumber(hidden)} more`}
              </button>
            ) : null}
          </section>
        )
      })}
    </div>
  )
}

/** One meter per shared allowance: who shares it, and what the selected transfer draws from it. */
export function AllowanceMeters({ board, card, selected }: { board: BoardData; card: ClientCard; selected: BoardRow | null }) {
  if (board.shared.length === 0) return null
  return (
    <div className="pm-meters">
      {board.shared.map((s) => {
        const draw = selected ? selected.result.allowances.find((a) => a.allowance.id === s.id) : undefined
        const n = formatNumber(s.programmes.length)
        const who = s.allowance.group ? `All ${n} ${s.label} partners share it` : `${n} partners share it`
        const uses = draw && selected
          ? `; this transfer to ${selected.programme.shortName} ${draw.remaining === 0 ? 'uses all of it' : `uses ${formatNumber(draw.uses)}`}`
          : ''
        return (
          <div key={s.id} className="pm-meters__item">
            <CapMeter
              allowance={s.allowance}
              pointsName={card.pointsName}
              legend={false}
              title={<><strong>{s.label}</strong> <span className="pm-meters__amt">{allowanceText(s.allowance, card.pointsName)}</span></>}
              segments={draw && selected ? [{ id: selected.programme.slug, label: `To ${selected.programme.shortName}`, amount: draw.uses, current: true }] : []}
              asked={draw && selected ? selected.result.asked : undefined}
            />
            <p className="pm-meters__note">{who}{uses}.</p>
          </div>
        )
      })}
    </div>
  )
}
