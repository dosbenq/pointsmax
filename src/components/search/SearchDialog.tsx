'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { data } from '@/lib/guide/client-data'
import { buildSearchIndex, popular, search, type NewsEntry, type SearchItem } from './search-index'

export interface SearchDialogProps {
  open: boolean
  onClose: () => void
  /** The news headlines (passed down from the server: the news file is server-only). */
  news: NewsEntry[]
}

/**
 * A plain dialog: one field and a list. Type to find a card, a programme, a
 * bank or a news item; the arrow keys move through the list, Enter opens the
 * result, Escape closes. Loaded by SearchTrigger only when first opened.
 */
export function SearchDialog({ open, onClose, news }: SearchDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const items = useMemo(() => buildSearchIndex(data, news), [news])
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const groups = q.trim() ? search(items, q) : popular(items)
  const flat = groups.flatMap((g) => g.items)
  const at = Math.min(active, Math.max(0, flat.length - 1))
  const optionId = (i: SearchItem) => `sr-opt-${i.kind}-${i.id}`

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) {
      setQ('')
      setActive(0)
      d.showModal()
    } else if (!open && d.open) d.close()
  }, [open])

  const go = (item: SearchItem | undefined) => {
    if (!item) return
    dialog.current?.close()
    router.push(item.href)
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive(flat.length ? (at + 1) % flat.length : 0)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(flat.length ? (at - 1 + flat.length) % flat.length : 0)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(flat[at])
    }
  }

  useEffect(() => {
    const el = flat[at] ? document.getElementById(optionId(flat[at])) : null
    el?.scrollIntoView({ block: 'nearest' })
  })

  const position = new Map(flat.map((item, i) => [optionId(item), i]))
  return (
    <dialog ref={dialog} className="sr-dialog" aria-labelledby="sr-title" onClose={onClose} onClick={(e) => { if (e.target === dialog.current) dialog.current?.close() }}>
      <div className="sr-body">
        <div className="sr-head">
          <h2 id="sr-title" className="pm-sr">Search</h2>
          <label htmlFor="sr-q" className="pm-fieldlabel">Find a card, programme, bank or news</label>
          <button type="button" className="sr-close" onClick={() => dialog.current?.close()} aria-label="Close">×</button>
        </div>
        <input
          id="sr-q"
          type="text"
          enterKeyHint="go"
          className="pm-input"
          role="combobox"
          aria-expanded={flat.length > 0}
          aria-controls="sr-list"
          aria-autocomplete="list"
          aria-activedescendant={flat[at] ? optionId(flat[at]) : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Atlas, KrisFlyer, HDFC, caps…"
          value={q}
          onChange={(e) => { setQ(e.target.value); setActive(0) }}
          onKeyDown={onKey}
          autoFocus
        />
        <p className="pm-sr" role="status" aria-live="polite">{q.trim() ? (flat.length ? `${flat.length} ${flat.length === 1 ? 'result' : 'results'}` : 'No results') : ''}</p>
        <div id="sr-list" role="listbox" aria-label="Results" className="sr-list">
          {groups.map((g) => (
            <div key={g.kind} role="group" aria-labelledby={`sr-g-${g.kind}`}>
              <p id={`sr-g-${g.kind}`} className="sr-group" role="presentation">{g.title}</p>
              {g.items.map((item) => {
                const i = position.get(optionId(item)) ?? -1
                return (
                  <div
                    key={optionId(item)}
                    id={optionId(item)}
                    role="option"
                    aria-selected={i === at}
                    className="sr-opt"
                    onMouseMove={() => { if (i !== at) setActive(i) }}
                    onClick={() => go(item)}
                  >
                    <span className="sr-opt__title">{item.title}</span>
                    <span className="sr-opt__sub">{item.sub}</span>
                  </div>
                )
              })}
            </div>
          ))}
          {q.trim() && flat.length === 0 ? <p className="sr-empty">Nothing matches “{q}”. Try a card, a bank or an airline.</p> : null}
        </div>
        <p className="sr-keys" aria-hidden>↑ ↓ to move, Enter to open, Esc to close</p>
      </div>
    </dialog>
  )
}
