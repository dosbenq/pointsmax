'use client'

import { useMemo, useState } from 'react'
import { lookInside, type InsideData } from '@/lib/money/inside'
import { shortName } from '@/lib/money/names'
import type { Portfolio } from '@/lib/money/portfolio'
import { Amount } from '../amount'
import { percent } from '../words'
import { byMouse, useSeen, useSize } from './kit'
import { tiles } from './tiles'

const SIZES = [['large', 'Large companies'], ['mid', 'Mid-sized'], ['small', 'Small']] as const
/** Tiles after this many are gathered: past them a tile is a speck. */
const MOST = 60
const HEAD = 19

/** Through the funds, to the companies: every one a tile, blue where it is held as shares and green where a fund holds it. */
export function Owned({ p, data, onOpen }: { p: Portfolio; data: InsideData | null; onOpen(key: string): void }) {
  const inside = useMemo(() => (data ? lookInside(p, data) : null), [p, data])
  const [box, { w, h }] = useSize<HTMLDivElement>()
  const [on, setOn] = useState<string | null>(null)
  const seen = useSeen(box)
  const laid = useMemo(() => {
    if (!inside || !w || !h) return []
    const list = inside.companies.slice(0, MOST)
    const sectors = [...new Set(list.map((c) => c.sector))].map((name) => ({ name, list: list.filter((c) => c.sector === name) }))
    return tiles(sectors, (s) => s.list.reduce((n, c) => n + c.share, 0), { x: 0, y: 0, w: w + 6, h: h + 6 }).map((s) => {
      const head = s.h > 60 && s.w > 70 ? HEAD : 0
      return { ...s, head, tiles: tiles(s.item.list, (c) => c.share, { x: s.x, y: s.y + head, w: s.w - 6, h: s.h - head - 6 }) }
    })
  }, [inside, w, h])
  if (!inside) return null
  const one = inside.companies.find((c) => c.isin === on)
  const top = inside.companies[0]
  const pair = inside.overlaps[0]
  const mine = (isin: string) => p.positions.find((x) => x.isins.includes(isin))
  return (
    <section className="mo-section" aria-labelledby="mo-in-h">
      <h2 id="mo-in-h" className="pm-h2">What you really own</h2>
      <p className="mo-sub mb__line" aria-live="polite">
        {one ? <><strong>{shortName(one.name)}</strong>, {one.sector.toLowerCase()}: <Amount paise={one.value} />, or {percent(one.share)} of your equity{one.ways > 1 ? `, held ${one.ways} ways` : one.direct ? ', as shares' : ', through one fund'}.</> : <>Your funds opened up, down to the companies. The largest is {shortName(top.name)}, {percent(top.share)} of your equity{top.ways > 1 ? `, held ${top.ways} ways` : ''}.{pair && pair.share >= 0.2 ? <> {shortName(pair.a)} and {shortName(pair.b)} are {percent(pair.share, 0)} the same.</> : null}</>}
      </p>
      <div ref={box} className="mt" data-seen={seen ? '' : undefined} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOn(null) }}>
        {laid.map((s, n) => (
          <div key={s.item.name}>
            {s.head ? <span className="mt__sector" style={{ left: s.x, top: s.y, width: s.w - 8 }}>{s.item.name} {percent(s.item.list.reduce((m, c) => m + c.share, 0), 0)}</span> : null}
            {s.tiles.map((t) => {
              const c = t.item
              const held = c.direct > 0 ? mine(c.isin) : undefined
              const roomy = t.w > 54 && t.h > 30
              return (
                <button key={c.isin} type="button" className="mt__one" data-on={on === c.isin ? '' : undefined} aria-label={`${shortName(c.name)}, ${percent(c.share)}`} style={{ left: t.x, top: t.y, width: Math.max(1, t.w - 2), height: Math.max(1, t.h - 2), '--own': `${c.direct * 100}%`, '--i': n } as React.CSSProperties} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOn(c.isin) }} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setOn(c.isin) }} onClick={(e) => { if (held && (byMouse(e) || on === c.isin)) onOpen(held.key); else setOn(c.isin) }}>
                  {roomy ? <span><i>{shortName(c.name)}</i>{t.h > 46 ? <b>{percent(c.share)}</b> : null}</span> : null}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className="mt__foot">
        <ul className="mo-key"><li><i style={{ background: 'rgb(var(--pm-k-shares))' }} />Your own shares</li><li><i style={{ background: 'rgb(var(--pm-k-equity))' }} />Through a fund</li></ul>
        <p>{SIZES.filter(([id]) => inside.sizes[id] > 0.005).map(([id, name]) => `${name} ${percent(inside.sizes[id], 0)}`).join(', ')}</p>
      </div>
      {inside.unseen.length ? <p className="mo-note">{inside.unseen.length} {inside.unseen.length === 1 ? 'holding' : 'holdings'} could not be seen into.</p> : null}
    </section>
  )
}
