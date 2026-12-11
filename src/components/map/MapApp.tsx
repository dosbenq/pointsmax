'use client'

// The map page's island: your figures, the toolbar, the drawn map (loaded
// lazily), the place card and the list. The server renders it with the
// default home and no marks, so the list is real HTML before any script runs;
// saved or shared marks arrive after hydration without moving anything (see
// map.css and the prepaint script in the page).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'
import { HOMES, homeOf, PLACES } from '@/lib/geo/places'
import { isEmptyMap, mapShareHref, type MapState } from '@/lib/guide/store/map-state'
import { useMap, useSharedMap } from '@/lib/guide/store/map-store'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { FILTERS, groupRows, matches, placeRows, plural, REACH_ORDER, REACH_TEXT, rowLabel, summarise, type MapFilter, type PlaceRow, type ReachByPlace } from './model'
import type { Lens, MapHandle, MapView } from './renderer'
import { BeenIcon, CloseIcon, HomeIcon, HomeMark, LinkIcon, MinusIcon, PlaceMark, PlusIcon, ReachMark, WantIcon } from './icons'

const LENSES: { id: Lens; label: string }[] = [
  { id: 'world', label: 'World' },
  { id: 'home', label: 'From home' },
  { id: 'globe', label: 'Globe' },
]
const TOPOLOGY_URL = '/geo/countries.json'
const PHONE = '(max-width: 47.99rem)'

const km = (n: number) => formatNumber(n)

// Start the renderer and the shapes as soon as this module runs in the browser,
// not after hydration: on a slow phone that is most of the wait before the map.
let early: { renderer: Promise<typeof import('./renderer')>; topology: Promise<unknown> } | null = null
function loadMap() {
  if (!early) {
    early = {
      renderer: import('./renderer'),
      topology: fetch(TOPOLOGY_URL).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    }
  }
  return early
}
if (typeof window !== 'undefined') loadMap()

export function MapApp({ reach }: { /** Reach per place, from the trip engine once it exists. Not supplied yet. */ reach?: ReachByPlace }) {
  const { state, store, hydrated } = useMap()
  const search = useSearch()
  const shared = useSharedMap(hydrated ? search : '')
  const view: MapState = shared ?? state
  const readOnly = shared !== null
  const home = homeOf(view.home)
  const rows = useMemo(() => placeRows(PLACES, view, reach), [view, reach])
  const summary = useMemo(() => summarise(rows), [rows])

  const [filter, setFilter] = useState<MapFilter>('all')
  const [lens, setLens] = useState<Lens>('world')
  const [selected, setSelected] = useState<string | null>(null)
  const [cardRight, setCardRight] = useState(false)
  const [said, setSaid] = useState('')
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')

  const canvas = useRef<HTMLDivElement>(null)
  const mapBox = useRef<HTMLElement>(null)
  const cardClose = useRef<HTMLButtonElement>(null)
  const handle = useRef<MapHandle | null>(null)
  const selectFromMap = useRef<((id: string) => void) | null>(null)

  const mapView: MapView = useMemo(
    () => ({ home, rows: rows.map((r) => ({ ...r, visible: matches(r, filter) })), selected, beenCountries: summary.beenCountries }),
    [home, rows, filter, selected, summary.beenCountries],
  )
  const latest = useRef(mapView)
  const lensRef = useRef(lens)
  useEffect(() => {
    latest.current = mapView
    handle.current?.update(mapView)
  }, [mapView])
  useEffect(() => {
    lensRef.current = lens
  }, [lens])

  // Load the renderer and the shapes in parallel, once.
  useEffect(() => {
    let alive = true
    let h: MapHandle | null = null
    const { renderer, topology } = loadMap()
    renderer.then(({ createMap }) => {
      if (!alive || !canvas.current) return
      h = createMap(canvas.current, { lens: lensRef.current, topology, onSelect: (id) => selectFromMap.current?.(id) })
      h.update(latest.current)
      handle.current = h
    })
    return () => {
      alive = false
      h?.destroy()
      handle.current = null
    }
  }, [])

  const say = (text: string) => {
    setSaid('')
    window.setTimeout(() => setSaid(text), 30)
  }

  const select = useCallback((id: string, from: 'map' | 'list') => {
    setSelected(id)
    const phone = window.matchMedia(PHONE).matches
    requestAnimationFrame(() => {
      handle.current?.focus(id)
      if (phone && from === 'list') {
        // The card is a sheet over the lower part of the screen: bring the map up above it.
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        mapBox.current?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
      }
      if (!phone) {
        // Desktop: the card sits on the side of the map away from the place.
        window.setTimeout(() => {
          const xy = handle.current?.pos(id)
          setCardRight(!!xy && xy[0] < 360)
        }, 0)
      }
      cardClose.current?.focus({ preventScroll: true })
    })
  }, [])
  useEffect(() => {
    selectFromMap.current = (id) => select(id, 'map')
  }, [select])

  const close = useCallback(() => {
    const id = selected
    setSelected(null)
    // Back to the place's row (it is always in the list), before the card goes.
    if (id) (document.querySelector<HTMLElement>(`[data-open="${id}"]`) ?? document.getElementById('mp-list'))?.focus({ preventScroll: true })
  }, [selected])

  useEffect(() => {
    if (!selected) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [selected, close])

  const toggle = (kind: 'been' | 'want', row: PlaceRow) => {
    if (readOnly) return
    const on = !row[kind]
    store.toggle(kind, row.id)
    say(`${row.name} ${on ? 'marked' : 'unmarked'}: ${kind === 'been' ? 'been' : 'want to go'}.`)
  }

  const setLensTo = (next: Lens) => {
    setLens(next)
    handle.current?.setLens(next)
  }

  const copy = async () => {
    const href = `${window.location.origin}${mapShareHref(view)}`
    try {
      await navigator.clipboard.writeText(href)
      setCopied('yes')
      say('Link to your map copied.')
    } catch {
      setCopied('failed')
    }
  }
  useEffect(() => {
    if (copied !== 'yes') return
    const t = window.setTimeout(() => setCopied('no'), 2400)
    return () => window.clearTimeout(t)
  }, [copied])

  const groups = groupRows(rows, filter)
  const shownCount = groups.reduce((n, g) => n + g.rows.length, 0)
  const open = rows.find((r) => r.id === selected) ?? null
  const empty = isEmptyMap(view)
  const hydratedAttr = hydrated ? { 'data-hydrated': '' } : {}
  // Reach comes from the trip engine; until it is supplied nothing about reach is shown.
  const hasReach = rows.some((r) => r.reach !== null)

  return (
    <>
      <div className="mp-head">
        <div className="mp-head__text">
          <p className="pm-eyebrow">Your map</p>
          <h1 className="pm-h1 mp-title">Your travel map</h1>
          <p className="pm-lead mp-lead">
            Mark where you have been and where you want to go. It stays in this browser; share it by link. Next, it will show which of these places your points can reach.
          </p>
        </div>
        <div className="mp-head__side">
          <div className="mp-summary" {...hydratedAttr} data-state={hydrated ? (empty ? 'start' : 'figs') : undefined}>
            <p className="mp-start">
              <span className="pm-eyebrow">Start your map</span>
              <span>Open a place and mark it: <strong>been</strong>, or <strong>want to go</strong>.</span>
            </p>
            <dl className="mp-figs" aria-label={readOnly ? 'Their travel so far' : 'Your travel so far'}>
              {([
                ['Been', summary.been, plural(summary.been, 'place', 'places')],
                ['Countries', summary.beenCountries.length, plural(summary.beenCountries.length, 'country', 'countries')],
                ['Want to go', summary.want, plural(summary.want, 'place', 'places')],
              ] as const).map(([k, n, unit]) => (
                <div className="mp-fig" key={k}>
                  <dt className="pm-eyebrow">{k}</dt>
                  <dd className="pm-fig"><span className="pm-fig__n">{formatNumber(n)}</span><span className="pm-fig__unit">{unit}</span></dd>
                </div>
              ))}
            </dl>
          </div>
          {(
            <div className="mp-share">
              <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm mp-share__btn" onClick={copy} aria-label={readOnly ? 'Copy a link to this map' : 'Copy a link to your map'}>
                <LinkIcon />
                <span className="mp-share__label">{copied === 'yes' ? 'Link copied' : 'Copy link'}</span>
              </button>
              {copied === 'failed' ? (
                <input className="pm-input mp-share__input" readOnly value={`${window.location.origin}${mapShareHref(view)}`} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} />
              ) : null}
            </div>
          )}
        </div>
      </div>

      <div className="pm-notice mp-shared" role="note" {...hydratedAttr} data-show={readOnly ? '' : undefined}>
        <p>
          This is a map someone shared with you.
          {readOnly && !isEmptyMap(state) ? ' Making it yours replaces your own marks in this browser.' : ''}
        </p>
        <div className="mp-shared__actions">
          <button type="button" className="pm-btn pm-btn--sm" onClick={() => { if (shared) store.set(shared); replaceSearch('') }}>Make it mine</button>
          {readOnly && !isEmptyMap(state) ? <button type="button" className="pm-textbtn" onClick={() => replaceSearch('')}>Back to my map</button> : null}
        </div>
      </div>

      <section className="mp" aria-label="Map and places">
        <a className="mp-skip" href="#mp-list">Skip to the list of places</a>
        <div className="mp-bar">
          <label className="mp-homepick">
            <span className="mp-homepick__k"><HomeIcon /><span>Home</span></span>
            <select className="mp-homepick__sel" aria-label="Home city" value={view.home} disabled={readOnly} onChange={(e) => { store.setHome(e.target.value); say(`Home is ${homeOf(e.target.value).name}.`) }}>
              {HOMES.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </label>
          <div className="mp-seg" role="group" aria-label="Map view">
            {LENSES.map((l) => (
              <button key={l.id} type="button" className="mp-seg__b" aria-pressed={lens === l.id} onClick={() => setLensTo(l.id)}>{l.label}</button>
            ))}
          </div>
          <div className="pm-chips mp-filters" role="group" aria-label="Show">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className="pm-chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label} <span className="pm-chip__n">{formatNumber(summary.counts[f.id])}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mp-body">
          <figure className="mp-map" ref={mapBox} aria-labelledby="mp-legend">
            <div
              className="mp-canvas"
              ref={canvas}
              tabIndex={0}
              role="group"
              aria-label={`Map${lens === 'home' ? ' from home' : lens === 'globe' ? ', globe' : ''}. Arrow keys move it, plus and minus zoom. The same places are in the list.`}
            />
            <div className="mp-zoom" role="group" aria-label="Zoom">
              <button type="button" className="mp-zb" aria-label="Zoom in" onClick={() => handle.current?.zoom('in')}><PlusIcon /></button>
              <button type="button" className="mp-zb" aria-label="Zoom out" onClick={() => handle.current?.zoom('out')}><MinusIcon /></button>
              <button type="button" className="mp-zb" aria-label={`Back to ${home.name}`} onClick={() => handle.current?.zoom('reset')}><HomeIcon /></button>
            </div>
            <figcaption className="mp-legend" id="mp-legend">
              <span className="mp-legend__item"><HomeMark />Home</span>
              {hasReach ? REACH_ORDER.map((r) => <span className="mp-legend__item" key={r}><ReachMark reach={r} />{REACH_TEXT[r].label}</span>) : <span className="mp-legend__item"><PlaceMark />Place</span>}
              <span className="mp-legend__item"><span className="mp-mk mp-mk--been"><BeenIcon /></span>Been</span>
              <span className="mp-legend__item"><span className="mp-mk mp-mk--want"><WantIcon /></span>Want to go</span>
              <span className="mp-legend__item"><span className="mp-swatch" />Country you have been to</span>
              {lens === 'home' ? <span className="mp-legend__item mp-legend__note">Rings every 2,500 km; straight lines are the shortest routes</span> : null}
            </figcaption>
            {open ? (
              <div className={`mp-card${cardRight ? ' is-right' : ''}`} role="dialog" aria-modal="false" aria-labelledby="mp-card-title">
                <div className="mp-card__head">
                  <div>
                    <p className="pm-eyebrow">{open.country}</p>
                    <h2 className="pm-h3 mp-card__title" id="mp-card-title">{open.name}</h2>
                  </div>
                  <button type="button" className="mp-card__x" ref={cardClose} onClick={close} aria-label={`Close ${open.name}`}><CloseIcon /></button>
                </div>
                <p className="mp-card__dist"><span className="pm-fig"><span className="pm-fig__n">{km(open.km)}</span><span className="pm-fig__unit">km from {home.name}</span></span></p>
                {open.reach ? <p className="mp-card__reach"><ReachMark reach={open.reach} /><span><strong>{REACH_TEXT[open.reach].label}.</strong></span></p> : null}
                <p className="mp-card__meta">Flights leave {home.name} heading {open.heading}. {open.airports.length > 1 ? 'Airports' : 'Airport'}: {open.airports.join(', ')}.</p>
                {readOnly ? (
                  <p className="mp-card__marks">{open.been ? 'Been here.' : open.want ? '' : 'Not marked.'}{open.been && open.want ? ' ' : ''}{open.want ? 'Wants to go.' : ''}</p>
                ) : (
                  <div className="mp-card__acts">
                    <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm mp-act" aria-pressed={open.been} onClick={() => toggle('been', open)}><BeenIcon /><span>Been here</span></button>
                    <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm mp-act mp-act--want" aria-pressed={open.want} onClick={() => toggle('want', open)}><WantIcon /><span>Want to go</span></button>
                  </div>
                )}
              </div>
            ) : null}
          </figure>

          <section className="mp-side" aria-labelledby="mp-list-h">
            <h2 className="mp-side__h" id="mp-list-h">Places <span className="mp-side__n">{formatNumber(shownCount)}</span></h2>
            <div className="mp-list" id="mp-list" tabIndex={-1} {...hydratedAttr}>
              {groups.length ? groups.map((g) => (
                <section className="mp-group" key={g.id} aria-labelledby={`mp-g-${g.id}`}>
                  <h3 className="mp-group__h pm-eyebrow" id={`mp-g-${g.id}`}>{g.name} <span className="mp-group__n">{formatNumber(g.rows.length)}</span></h3>
                  <ul className="mp-rows">
                    {g.rows.map((r) => (
                      <li key={r.id} className="mp-row" data-sel={r.id === selected ? '' : undefined}>
                        <button type="button" className="mp-row__main" data-open={r.id} aria-label={rowLabel(r, home, km(r.km))} onClick={() => select(r.id, 'list')}>
                          {r.reach ? <span className="mp-row__sym"><ReachMark reach={r.reach} /></span> : null}
                          <span className="mp-row__txt"><span className="mp-row__name">{r.name}</span><span className="mp-row__meta">{r.country}</span></span>
                          <span className="mp-row__dist">{km(r.km)} km</span>
                        </button>
                        <button type="button" className="mp-tg mp-tg--been" aria-pressed={r.been} disabled={readOnly} aria-label={`Been to ${r.name}`} onClick={() => toggle('been', r)}><BeenIcon /></button>
                        <button type="button" className="mp-tg mp-tg--want" aria-pressed={r.want} disabled={readOnly} aria-label={`Want to go to ${r.name}`} onClick={() => toggle('want', r)}><WantIcon /></button>
                      </li>
                    ))}
                  </ul>
                </section>
              )) : (
                <p className="mp-empty">{filter === 'been' ? 'No place marked as been yet.' : 'No place marked as want to go yet.'} Open a place in the list or on the map and mark it.</p>
              )}
            </div>
          </section>
        </div>
      </section>
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
    </>
  )
}
