'use client'

import Link from 'next/link'
import { useEffect, useId, useMemo, useState, useSyncExternalStore, type CSSProperties } from 'react'
import type { ClientCard } from '@/lib/guide/calc'
import { formatDate, formatNumber } from '@/lib/guide/calc/format'
import { cn } from '../guide/cn'
import { CardObject } from '../ui/CardObject'
import { Sheet } from '../ui/Sheet'
import { StatusMark } from '../ui/StatusMark'
import { TransitionLink } from '../ui/view-transitions'
import '../ui/charts.css'
import { EMPTY_FILTER, FIT_GROUPS, FIT_TITLE, filterFromQuery, filterToQuery, isEmptyFilter, passes, type CardFilter, type FitGroup, type IndexEntry, type SourceClass } from './facts'
import { WalletButton } from '../ui/WalletButton'

export interface IndexBank { slug: string; name: string; short: string; accent: string }
export interface IndexProgramme { slug: string; name: string; group: FitGroup }

const SOURCES: { value: SourceClass | null; label: string }[] = [
  { value: null, label: 'Any' },
  { value: 'published', label: 'Published by the bank' },
  { value: 'reported', label: 'Reported only' },
  { value: 'none', label: 'No transfers' },
]
const MAX_COMPARE = 3
const noSubscribe = () => () => {}
/** A bank with more cards than this shows its first ones (flagships lead) and a button for the rest. */
const COLLAPSE_AT = 8

function activeCount(f: CardFilter): number {
  return f.banks.length + (f.programme ? 1 : 0) + f.groups.length + (f.change ? 1 : 0) + (f.source ? 1 : 0)
}

/** The facets, used in the desktop bar and in the phone sheet. Each option shows how many cards it would leave. */
function Facets({ filter, set, entries, banks, programmes, names }: {
  filter: CardFilter
  set: (f: CardFilter) => void
  entries: IndexEntry[]
  banks: IndexBank[]
  programmes: IndexProgramme[]
  names: Record<string, string>
}) {
  const selectId = useId()
  const count = (f: CardFilter) => entries.filter((e) => passes(e, f, names)).length
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  return (
    <div className="pmc-facets">
      <div className="pmc-facet" role="group" aria-label="Bank">
        <p className="pm-label">Bank</p>
        <div className="pmc-facet__chips">
          {banks.map((b) => {
            const n = count({ ...filter, banks: [b.slug] })
            const on = filter.banks.includes(b.slug)
            return (
              <button key={b.slug} type="button" className="pm-chip pmc-chip pm-accent" style={{ '--accent': b.accent } as CSSProperties} aria-pressed={on} disabled={!on && n === 0} onClick={() => set({ ...filter, banks: toggle(filter.banks, b.slug) })}>
                <span aria-hidden className="pmc-chip__dot" />{b.short}<span className="pmc-chip__n">{formatNumber(n)}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="pmc-facet" role="group" aria-label="Reaches">
        <p className="pm-label">Reaches</p>
        <div className="pmc-facet__chips">
          {FIT_GROUPS.map((g) => {
            const on = filter.groups.includes(g)
            const n = count({ ...filter, groups: on ? filter.groups : [...filter.groups, g] })
            return (
              <button key={g} type="button" className="pm-chip pmc-chip" aria-pressed={on} disabled={!on && n === 0} onClick={() => set({ ...filter, groups: toggle(filter.groups, g) })}>
                {g === 'Unaligned' ? 'Other airlines' : FIT_TITLE[g]}<span className="pmc-chip__n">{formatNumber(n)}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="pmc-facet pmc-facet--row">
        <div className="pmc-facet__select">
          <label htmlFor={selectId} className="pm-label">Reaches the programme</label>
          <select id={selectId} value={filter.programme ?? ''} onChange={(e) => set({ ...filter, programme: e.target.value || null })}>
            <option value="">Any programme</option>
            {FIT_GROUPS.map((g) => (
              <optgroup key={g} label={FIT_TITLE[g]}>
                {programmes.filter((p) => p.group === g).map((p) => {
                  const n = count({ ...filter, programme: p.slug })
                  return <option key={p.slug} value={p.slug} disabled={n === 0}>{p.name} ({formatNumber(n)})</option>
                })}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="pmc-facet" role="group" aria-label="Rates">
          <p className="pm-label">Rates</p>
          <div className="pmc-facet__chips">
            {SOURCES.map((s) => (
              <button key={s.label} type="button" className="pm-chip pmc-chip" aria-pressed={filter.source === s.value} onClick={() => set({ ...filter, source: s.value })}>
                {s.label}{s.value ? <span className="pmc-chip__n">{formatNumber(count({ ...filter, source: s.value }))}</span> : null}
              </button>
            ))}
          </div>
        </div>
        <div className="pmc-facet" role="group" aria-label="Announced change">
          <p className="pm-label">Changes</p>
          <div className="pmc-facet__chips">
            <button type="button" className="pm-chip pmc-chip" aria-pressed={filter.change} onClick={() => set({ ...filter, change: !filter.change })}>
              Has an announced change<span className="pmc-chip__n">{formatNumber(count({ ...filter, change: true }))}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Tile({ entry, card, accent, named, comparing, onCompare, compareFull }: {
  entry: IndexEntry
  card: ClientCard
  accent: string
  named: boolean
  comparing: boolean
  onCompare: () => void
  compareFull: boolean
}) {
  const n = entry.programmes.length
  return (
    <li className="pmc-tile pm-accent" style={{ '--accent': accent } as CSSProperties}>
      <div className="pmc-tile__stage">
        {entry.change ? <span className="pmc-tag pmc-tile__flag">Changes {formatDate(entry.change)}</span> : entry.availability !== 'open' ? <span className="pmc-tag pmc-tile__flag" data-tone="quiet">{entry.availability === 'closed' ? 'Closed to new' : 'Invitation'}</span> : null}
        <span className="pmc-tile__object"><CardObject card={card} size="fill" tilt={false} transitionName={named ? true : undefined} /></span>
      </div>
      <div className="pmc-tile__body">
        <TransitionLink href={`/cards/${entry.slug}`} className="pmc-tile__name pm-co-host">{entry.name}</TransitionLink>
        <p className="pmc-tile__reach">
          {n ? <><strong className="pm-num">{formatNumber(n)}</strong> {n === 1 ? 'programme' : 'programmes'}</> : 'No transfers'}
        </p>
        {entry.best ? (
          <p className="pmc-tile__best">
            <span className="pmc-tile__words">{entry.best.words}</span>
            <span className="pmc-tile__ratio">{entry.best.ratio}</span>
            {' '}in {entry.best.programme} <StatusMark tier={entry.best.tier} compact />
          </p>
        ) : <p className="pmc-tile__best">{entry.source === 'none' ? `${entry.pointsName} stay with the bank` : 'Not confirmed'}</p>}
      </div>
      <div className="pmc-tile__actions">
        <label className={cn('pmc-compare', comparing && 'is-on')}>
          <input type="checkbox" checked={comparing} disabled={!comparing && compareFull} onChange={onCompare} />
          <span>Compare</span>
          <span className="pm-sr"> {entry.name}</span>
        </label>
        <WalletButton card={entry.slug} name={entry.name} size="tile" />
      </div>
    </li>
  )
}

/**
 * The card wall: every card as an object on its bank's ground, grouped by
 * bank, flagships first, filtered instantly (bank, alliance, programme,
 * announced change, who publishes the rates) with search. State mirrors to
 * the URL. On phones the facets live in a sheet with a live count; the grid
 * is two up. Prerendered unfiltered.
 */
export function CardsIndex({ entries, cards, banks, programmes }: {
  entries: IndexEntry[]
  cards: Record<string, ClientCard>
  banks: IndexBank[]
  programmes: IndexProgramme[]
}) {
  // Until the reader touches a control, the filter is whatever the URL says (empty on the server and in hydration).
  const [touched, setFilter] = useState<CardFilter | null>(null)
  const search = useSyncExternalStore(noSubscribe, () => window.location.search, () => '')
  const fromUrl = useMemo(() => filterFromQuery(search, { banks: banks.map((b) => b.slug), programmes: programmes.map((p) => p.slug) }), [search, banks, programmes])
  const filter = touched ?? fromUrl
  const [sheet, setSheet] = useState(false)
  const [compare, setCompare] = useState<string[]>([])
  const [opened, setOpened] = useState<string[]>([])
  const searchId = useId()
  const names = useMemo(() => Object.fromEntries(programmes.map((p) => [p.slug, p.name])), [programmes])

  // Mirror the reader's filter to the URL, so it can be shared.
  useEffect(() => {
    if (!touched) return
    const q = filterToQuery(touched)
    window.history.replaceState(window.history.state, '', q ? `?${q}` : window.location.pathname)
  }, [touched])

  const shown = useMemo(() => entries.filter((e) => passes(e, filter, names)), [entries, filter, names])
  const groups = banks.map((b) => ({ bank: b, list: shown.filter((e) => e.bank === b.slug) })).filter((g) => g.list.length)
  const active = activeCount(filter)

  // Never a dead end: which single facet, dropped, brings cards back.
  const rescue = useMemo(() => {
    if (shown.length) return null
    const tries: { label: string; f: CardFilter }[] = []
    if (filter.q.trim()) tries.push({ label: `Clear the search “${filter.q.trim()}”`, f: { ...filter, q: '' } })
    if (filter.programme) tries.push({ label: `Any programme instead of ${names[filter.programme]}`, f: { ...filter, programme: null } })
    for (const g of filter.groups) tries.push({ label: `Drop ${FIT_TITLE[g]}`, f: { ...filter, groups: filter.groups.filter((x) => x !== g) } })
    if (filter.banks.length) tries.push({ label: 'Any bank', f: { ...filter, banks: [] } })
    if (filter.change) tries.push({ label: 'With or without a change', f: { ...filter, change: false } })
    if (filter.source) tries.push({ label: 'Any rate source', f: { ...filter, source: null } })
    return tries.map((t) => ({ ...t, n: entries.filter((e) => passes(e, t.f, names)).length })).filter((t) => t.n > 0).sort((a, b) => b.n - a.n)[0] ?? null
  }, [shown.length, filter, entries, names])

  const toggleCompare = (slug: string) => setCompare((c) => (c.includes(slug) ? c.filter((x) => x !== slug) : c.length >= MAX_COMPARE ? c : [...c, slug]))
  const summary = isEmptyFilter(filter) ? `${formatNumber(entries.length)} cards from ${formatNumber(banks.length)} banks` : `${formatNumber(shown.length)} of ${formatNumber(entries.length)} cards`

  return (
    <div className="pmc-index">
      <div className="pmc-bar">
        <div className="pmc-bar__top">
          <div className="pmc-search pm-field">
            <label htmlFor={searchId} className="pm-sr">Search cards</label>
            <span aria-hidden className="pmc-search__icon">⌕</span>
            <input id={searchId} type="search" value={filter.q} autoComplete="off" placeholder="Search cards or programmes" onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
          </div>
          <button type="button" className="pmc-filterbtn" onClick={() => setSheet(true)} aria-haspopup="dialog">
            Filters{active ? <span className="pmc-filterbtn__n">{formatNumber(active)}</span> : null}
          </button>
          <p className="pmc-bar__count" aria-live="polite">{summary}{!isEmptyFilter(filter) ? <> · <button type="button" className="pmc-clear" onClick={() => setFilter(EMPTY_FILTER)}>Clear</button></> : null}</p>
        </div>
        <div className="pmc-bar__facets">
          <Facets filter={filter} set={setFilter} entries={entries} banks={banks} programmes={programmes} names={names} />
        </div>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Filter cards">
        <Facets filter={filter} set={setFilter} entries={entries} banks={banks} programmes={programmes} names={names} />
        <div className="pmc-sheet__foot">
          <button type="button" className="pmc-clear" onClick={() => setFilter({ ...EMPTY_FILTER, q: filter.q })} disabled={!active}>Clear filters</button>
          <button type="button" className="pm-btn" onClick={() => setSheet(false)}>Show {formatNumber(shown.length)} {shown.length === 1 ? 'card' : 'cards'}</button>
        </div>
      </Sheet>

      {groups.length ? (
        <div className="pmc-wallgroups">
          {groups.map(({ bank, list }) => (
            <section key={bank.slug} id={bank.slug} className="pmc-bankgroup pm-accent scroll-mt-4" style={{ '--accent': bank.accent } as CSSProperties} aria-labelledby={`bank-${bank.slug}`}>
              <header className="pmc-bankgroup__head">
                <h2 id={`bank-${bank.slug}`} className="pmc-bankgroup__title">{bank.name}</h2>
                <span className="pmc-bankgroup__n">{formatNumber(list.length)} {list.length === 1 ? 'card' : 'cards'}</span>
                <Link href={`/banks/${bank.slug}`} className="pmc-bankgroup__link">How {bank.short} transfers work <span aria-hidden>→</span></Link>
              </header>
              <ul className="pmc-grid">
                {(isEmptyFilter(filter) && !opened.includes(bank.slug) && list.length > COLLAPSE_AT ? list.slice(0, COLLAPSE_AT) : list).map((e) => (
                  <Tile key={e.slug} entry={e} card={cards[e.slug]} accent={bank.accent} named comparing={compare.includes(e.slug)} compareFull={compare.length >= MAX_COMPARE} onCompare={() => toggleCompare(e.slug)} />
                ))}
              </ul>
              {isEmptyFilter(filter) && !opened.includes(bank.slug) && list.length > COLLAPSE_AT ? (
                <button type="button" className="pmc-more" onClick={() => setOpened([...opened, bank.slug])}>
                  Show all {formatNumber(list.length)} {bank.short} cards <span aria-hidden>↓</span>
                </button>
              ) : null}
            </section>
          ))}
        </div>
      ) : (
        <div className="pmc-empty">
          <p className="pmc-empty__title">No card matches all of that.</p>
          {rescue ? (
            <p className="pmc-empty__text">
              <button type="button" className="pmc-inline-link" onClick={() => setFilter(rescue.f)}>{rescue.label}</button> to see {formatNumber(rescue.n)} {rescue.n === 1 ? 'card' : 'cards'}.
            </p>
          ) : null}
          <button type="button" className="pm-btn pm-btn--ghost mt-4" onClick={() => setFilter(EMPTY_FILTER)}>Clear everything</button>
        </div>
      )}

      <div className="pmc-tray" data-show={compare.length ? 'true' : 'false'} aria-hidden={!compare.length} inert={!compare.length}>
        <div className="pmc-tray__inner" data-surface="night">
          <ul className="pmc-tray__cards">
            {compare.map((s) => <li key={s}><CardObject card={cards[s]} size="xs" shadow={false} tilt={false} /><span className="pm-sr">{cards[s]?.name}</span></li>)}
          </ul>
          <p className="pmc-tray__text">{compare.length < 2 ? 'Pick one more card to compare' : `${formatNumber(compare.length)} cards picked`}</p>
          <button type="button" className="pmc-clear" onClick={() => setCompare([])}>Clear</button>
          {compare.length >= 2 ? <Link href={`/compare?cards=${compare.join(',')}`} className="pm-btn pmc-tray__go">Compare <span aria-hidden>→</span></Link> : null}
        </div>
      </div>
    </div>
  )
}
