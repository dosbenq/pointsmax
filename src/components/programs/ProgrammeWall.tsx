'use client'

import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'
import { ALLIANCE_ACCENTS, type AccentGroup } from '@/lib/guide/accents'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { ProgrammeMark } from '../guide/art/emblems/ProgrammeMark'
import { IconFilter, IconSearch } from '../guide/art/icons/Icon'
import { Spot } from '../guide/art/spots/Spots'
import { Chip } from '../ui/charts'
import { LiveRegion } from '../ui/live-region'
import { Sheet } from '../ui/Sheet'
import { StatusMark } from '../ui/StatusMark'
import { TransitionLink, vtStyle } from '../ui/view-transitions'
import { GROUP_ORDER, groupId, groupTitle, type IndexEntry } from './facts'
import './programs.css'

type Kind = 'all' | 'airline' | 'hotel'

interface Filters {
  query: string
  kind: Kind
  groups: AccentGroup[]
  wallet: boolean
  confirmed: boolean
}

const NONE: Filters = { query: '', kind: 'all', groups: [], wallet: false, confirmed: false }

function words(s: string): string[] {
  return s.toLowerCase().split(/\s+/).filter(Boolean)
}

/**
 * "Pick where you want to go": the 36 programme emblems as a wall grouped by
 * alliance and hotels, each group in its accent. Search and filters are
 * instant; on a phone the filters live in a sheet. Every tile is prerendered,
 * so the wall works before hydration; filters only hide tiles.
 */
export function ProgrammeWall({ entries, groupLines }: { entries: IndexEntry[]; groupLines: Record<string, string> }) {
  const [f, setF] = useState<Filters>(NONE)
  const [sheet, setSheet] = useState(false)
  const { state, hydrated } = useWallet()
  const mine = useMemo(() => new Set(hydrated ? state.cards.map((c) => c.card) : []), [hydrated, state.cards])
  const hasWallet = mine.size > 0

  const visible = (e: IndexEntry) => {
    const q = words(f.query)
    const hay = `${e.name} ${e.shortName} ${e.operator} ${e.group} ${e.kind === 'hotel' ? 'hotel hotels' : 'airline airlines'}`.toLowerCase()
    if (q.length && !q.every((w) => hay.includes(w))) return false
    if (f.kind !== 'all' && e.kind !== f.kind) return false
    if (f.groups.length && !f.groups.includes(e.group)) return false
    if (f.confirmed && e.confirmedCards.length === 0) return false
    if (f.wallet && hasWallet && !(f.confirmed ? e.confirmedCards : e.cards).some((c) => mine.has(c))) return false
    return true
  }
  const shown = entries.filter(visible)
  const active = (f.kind !== 'all' ? 1 : 0) + f.groups.length + (f.wallet && hasWallet ? 1 : 0) + (f.confirmed ? 1 : 0)
  const set = (patch: Partial<Filters>) => setF((x) => ({ ...x, ...patch }))
  const toggleGroup = (g: AccentGroup) => set({ groups: f.groups.includes(g) ? f.groups.filter((x) => x !== g) : [...f.groups, g] })
  const count = (pred: (e: IndexEntry) => boolean) => entries.filter(pred).length

  const controls = (inSheet: boolean): ReactNode => (
    <div className="pw-filters" data-sheet={inSheet ? 'true' : undefined}>
      <fieldset className="pw-filters__set">
        <legend className="pm-label">Kind</legend>
        <div className="pw-filters__chips">
          {(['all', 'airline', 'hotel'] as const).map((k) => (
            <Chip key={k} as="button" pressed={f.kind === k} onClick={() => set({ kind: k })} count={k === 'all' ? entries.length : count((e) => e.kind === k)}>
              {k === 'all' ? 'All' : k === 'airline' ? 'Airlines' : 'Hotels'}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset className="pw-filters__set">
        <legend className="pm-label">Alliance</legend>
        <div className="pw-filters__chips">
          {GROUP_ORDER.filter((g) => g !== 'Hotels').map((g) => (
            <Chip key={g} as="button" pressed={f.groups.includes(g)} onClick={() => toggleGroup(g)} count={count((e) => e.group === g)}>{g}</Chip>
          ))}
        </div>
      </fieldset>
      <fieldset className="pw-filters__set">
        <legend className="pm-label">Routes</legend>
        <div className="pw-filters__chips">
          <Chip as="button" pressed={f.confirmed} onClick={() => set({ confirmed: !f.confirmed })}>Confirmed routes only</Chip>
          {hasWallet ? (
            <Chip as="button" pressed={f.wallet} onClick={() => set({ wallet: !f.wallet })}>Reachable from my wallet</Chip>
          ) : null}
        </div>
      </fieldset>
    </div>
  )

  const summary = shown.length === entries.length ? `All ${formatNumber(entries.length)} programmes` : `${formatNumber(shown.length)} of ${formatNumber(entries.length)} programmes`

  return (
    <div className="pw">
      <div className="pw-bar">
        <label className="pw-search pm-field">
          <IconSearch size={18} />
          <span className="pm-sr">Search programmes</span>
          <input type="search" value={f.query} onChange={(e) => set({ query: e.target.value })} placeholder="KrisFlyer, Marriott, oneworld" autoComplete="off" enterKeyHint="search" />
        </label>
        <button type="button" className="pw-bar__filters" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <IconFilter size={18} /> Filters{active ? <span className="pw-bar__count">{active}</span> : null}
        </button>
        <p className="pw-bar__summary" aria-hidden>{summary}</p>
      </div>
      <div className="pw-inline">{controls(false)}</div>
      <LiveRegion text={summary} />
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Filter programmes">
        {controls(true)}
        <div className="pw-sheet__foot">
          <button type="button" className="pp-link" onClick={() => setF({ ...NONE, query: f.query })}>Clear filters</button>
          <button type="button" className="pm-btn pm-btn--sm" onClick={() => setSheet(false)}>Show {formatNumber(shown.length)}</button>
        </div>
      </Sheet>

      {shown.length === 0 ? (
        <div className="pw-empty">
          <Spot name="no-matches" size={120} />
          <p>No programme matches. Try fewer filters.</p>
          <button type="button" className="pp-link" onClick={() => setF(NONE)}>Clear search and filters</button>
        </div>
      ) : null}

      {GROUP_ORDER.map((g) => {
        const items = entries.filter((e) => e.group === g)
        const live = items.filter(visible)
        return (
          <section key={g} id={groupId(g)} className="pw-group pm-accent" hidden={live.length === 0} style={{ '--accent': ALLIANCE_ACCENTS[g] } as CSSProperties} aria-labelledby={`pw-${groupId(g)}`}>
            <header className="pw-group__head">
              <h2 id={`pw-${groupId(g)}`} className="pw-group__title">{groupTitle(g)} <span>{live.length === items.length ? formatNumber(items.length) : `${formatNumber(live.length)} of ${formatNumber(items.length)}`}</span></h2>
              <p className="pw-group__line">{groupLines[g]}</p>
            </header>
            <ul className="pw-tiles">
              {items.map((e) => {
                const cards = f.confirmed ? e.confirmedCards : e.cards
                const mineHere = hasWallet ? cards.filter((c) => mine.has(c)).length : 0
                return (
                  <li key={e.slug} hidden={!visible(e)}>
                    <TransitionLink href={`/programs/${e.slug}`} className="pw-tile">
                      <span className="pw-tile__stage" aria-hidden>
                        <ProgrammeMark slug={e.slug} kind={e.kind} size={64} style={vtStyle('programme', e.slug)} />
                        <span className="pw-tile__shadow" />
                      </span>
                      <span className="pw-tile__name">{e.name}</span>
                      <span className="pw-tile__op">{e.operator}</span>
                      <span className="pw-tile__facts">
                        <span><span className="pm-num">{formatNumber(cards.length)}</span> {cards.length === 1 ? 'card' : 'cards'}{e.unconfirmed && !f.confirmed ? <span className="pw-tile__muted"> + {formatNumber(e.unconfirmed)} unconfirmed</span> : null}</span>
                        <span className="pw-tile__rate">
                          {e.best ? <>{e.bestLabel} <span className="pm-num">{e.best.text}</span> <StatusMark tier={e.best.tier} compact /></> : e.bestLabel}
                        </span>
                        {mineHere ? <span className="pw-tile__mine">{formatNumber(mineHere)} from your wallet</span> : null}
                      </span>
                    </TransitionLink>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
