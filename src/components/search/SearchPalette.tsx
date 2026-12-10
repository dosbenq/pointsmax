'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { ALLIANCE_ACCENTS, bankAccent } from '@/lib/guide/accents'
import { IconAirline, IconHotel } from '@/components/guide/art/icons/Icon'
import { CardObject } from '@/components/ui/CardObject'
import { Emblem } from '@/components/home/Emblem'
import {
  buildSearchIndex, itemKey, popular, pushRecent, RECENT_KEY, searchIndex, type GuideEntry, type ResultGroup, type SearchItem,
} from './search-index'
import './search.css'
import { transitionTo, vtName } from '@/components/ui/view-transitions'

export interface SearchPaletteProps {
  open: boolean
  onClose: () => void
  guides: GuideEntry[]
}

function readRecent(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function writeRecent(list: string[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list))
  } catch {
    // Storage blocked: recent items are a nicety.
  }
}

function Media({ item }: { item: SearchItem }) {
  if (item.kind === 'card') {
    const c = data.card(item.media)
    return c ? <span className="pm-sr-media pm-sr-media--card"><CardObject card={c} size="fill" tilt={false} shadow={false} /></span> : null
  }
  if (item.kind === 'programme') return <span className="pm-sr-media"><Emblem slug={item.media} size={32} eager /></span>
  if (item.kind === 'alliance') {
    return (
      <span className="pm-sr-media pm-sr-media--bank" style={{ '--acc': ALLIANCE_ACCENTS[item.id === 'hotels' ? 'Hotels' : item.id === 'oneworld' ? 'oneworld' : item.id === 'skyteam' ? 'SkyTeam' : 'Star Alliance'] } as React.CSSProperties}>
        {item.id === 'hotels' ? <IconHotel size={18} /> : <IconAirline size={18} />}
      </span>
    )
  }
  if (item.kind === 'bank') {
    return (
      <span className="pm-sr-media pm-sr-media--bank" style={{ '--acc': bankAccent(item.id) } as React.CSSProperties}>
        <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3.5 20.5h17" /></svg>
      </span>
    )
  }
  return (
    <span className="pm-sr-media pm-sr-media--guide">
      <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4.5h9.5L19 9v10.5H5z" /><path d="M14.5 4.5V9H19M8.5 13h7M8.5 16h5" /></svg>
    </span>
  )
}

/**
 * The search palette: one field over cards, programmes, banks and guides,
 * grouped by type, each row with its object at the left (the card, the
 * emblem) and its key fact at the right. Before typing: recent and popular
 * items. A combobox over a listbox: arrows move, Enter opens, Escape closes.
 * A centred panel from 40rem, a full-screen sheet on phones.
 */
export function SearchPalette({ open, onClose, guides }: SearchPaletteProps) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [recent, setRecent] = useState<string[]>([])
  const items = useMemo(() => buildSearchIndex(data, guides), [guides])
  const byKey = useMemo(() => new Map(items.map((i) => [itemKey(i), i])), [items])

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) {
      setRecent(readRecent())
      setQuery('')
      setActive(0)
      d.showModal()
      input.current?.focus()
    }
    if (!open && d.open) d.close()
  }, [open])

  const groups: ResultGroup[] = useMemo(() => {
    if (query.trim()) return searchIndex(items, query)
    const rec = recent.map((k) => byKey.get(k)).filter((i): i is SearchItem => i !== undefined)
    return [...(rec.length ? [{ kind: 'card' as const, title: 'Recent', items: rec, more: 0 }] : []), ...popular(items)]
  }, [query, items, recent, byKey])
  const flat = groups.flatMap((g) => g.items)
  const total = query.trim() ? groups.reduce((n, g) => n + g.items.length + g.more, 0) : 0
  const current = flat[Math.min(active, flat.length - 1)]
  const optionId = (i: number) => `${id}-opt-${i}`

  useEffect(() => {
    const el = document.getElementById(optionId(active))
    el?.scrollIntoView({ block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ids are stable for this instance
  }, [active])

  const go = (item: SearchItem, row?: HTMLElement | null) => {
    const next = pushRecent(readRecent(), itemKey(item))
    writeRecent(next)
    // The chosen card or emblem travels to its page (the same name the page's hero carries).
    const media = row?.querySelector<HTMLElement>('.pm-sr-media')
    if (media && (item.kind === 'card' || item.kind === 'programme')) {
      const name = vtName(item.kind, item.media)
      // A name must be unique: if the page already shows this card or emblem by that name, that one travels instead.
      const taken = [...document.querySelectorAll<HTMLElement>('[style*="view-transition-name"]')].some((el) => el.style.viewTransitionName === name)
      if (!taken) media.style.viewTransitionName = name
    }
    transitionTo(() => {
      onClose()
      router.push(item.href)
    })
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') setActive((a) => (flat.length ? (a + 1) % flat.length : 0))
    else if (e.key === 'ArrowUp') setActive((a) => (flat.length ? (a - 1 + flat.length) % flat.length : 0))
    else if (e.key === 'Home' && e.ctrlKey) setActive(0)
    else if (e.key === 'End' && e.ctrlKey) setActive(Math.max(0, flat.length - 1))
    else if (e.key === 'Enter') {
      if (current) go(current, document.getElementById(optionId(active)))
    } else return
    e.preventDefault()
  }

  // Index of each group's first option in the flat list.
  const starts = groups.map((_, gi) => groups.slice(0, gi).reduce((sum, g) => sum + g.items.length, 0))
  return (
    <dialog
      ref={dialog}
      className="pm-search"
      aria-label="Search PointsMax"
      data-surface="paper"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) onClose()
      }}
    >
      <div className="pm-search__bar">
        <svg aria-hidden viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" className="pm-search__icon"><circle cx="8.6" cy="8.6" r="5.6" /><path d="m13 13 4.2 4.2" strokeLinecap="round" /></svg>
        <input
          ref={input}
          type="search"
          className="pm-search__input"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={current ? optionId(Math.min(active, flat.length - 1)) : undefined}
          aria-label="Search cards, programmes, banks and guides"
          placeholder="Cards, programmes, banks, guides"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={onKey}
        />
        <kbd className="pm-search__esc" aria-hidden>Esc</kbd>
        <button type="button" className="pm-search__close" onClick={onClose}>Close</button>
      </div>

      <div ref={list} id={`${id}-list`} role="listbox" aria-label={query.trim() ? 'Results' : 'Suggestions'} className="pm-search__list">
        {groups.map((g, gi) => (
          <div key={`${g.title}-${gi}`} role="group" aria-labelledby={`${id}-g${gi}`} className="pm-search__group">
            <p id={`${id}-g${gi}`} className="pm-search__gtitle">{g.title}</p>
            {g.items.map((item, ii) => {
              const i = starts[gi] + ii
              return (
                <a
                  key={itemKey(item)}
                  id={optionId(i)}
                  href={item.href}
                  role="option"
                  aria-selected={i === active}
                  tabIndex={-1}
                  className="pm-sr-row"
                  onPointerMove={() => i !== active && setActive(i)}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
                    e.preventDefault()
                    go(item, e.currentTarget)
                  }}
                >
                  <Media item={item} />
                  <span className="pm-sr-row__text">
                    <span className="pm-sr-row__title">{item.title}</span>
                    <span className="pm-sr-row__sub">{item.sub}</span>
                  </span>
                  <span className="pm-sr-row__fact">{item.fact}</span>
                </a>
              )
            })}
            {g.more > 0 ? <p className="pm-search__more">and {formatNumber(g.more)} more {g.title.toLowerCase()}</p> : null}
          </div>
        ))}
        {query.trim() && groups.length === 0 ? (
          <p className="pm-search__empty">Nothing matches “{query.trim()}”. Try a card (Atlas), a programme (KrisFlyer), a bank (Axis) or an alliance (Star Alliance).</p>
        ) : null}
      </div>
      <p className="pm-sr" role="status" aria-live="polite">{query.trim() ? (total ? `${formatNumber(total)} results` : 'No results') : ''}</p>
      <div className="pm-search__foot" aria-hidden>
        <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
        <span><kbd>Enter</kbd> open</span>
        <span><kbd>Esc</kbd> close</span>
      </div>
    </dialog>
  )
}
