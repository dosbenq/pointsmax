'use client'

import { useCallback, useEffect, useState, type ComponentType } from 'react'
import { SearchIcon } from '@/components/shell/icons'
import type { SearchDialogProps } from './SearchDialog'
import type { NewsEntry } from './search-index'
import './search.css'

type Dialog = ComponentType<SearchDialogProps>

let loading: Promise<Dialog> | null = null
/** The dialog (and the data it searches) loads on first use, never with the page. */
function loadDialog(): Promise<Dialog> {
  loading ??= import('./SearchDialog').then((m) => m.SearchDialog).catch((e: unknown) => {
    loading = null
    throw e
  })
  return loading
}

function typing(el: Element | null): boolean {
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable
}

/**
 * The header's search control, and the "/" key (when not typing in a field
 * and no dialog is open). Opens a plain dialog that finds cards, programmes,
 * banks and news by name. Focus returns here when it closes.
 */
export function SearchTrigger({ news = [] }: { news?: NewsEntry[] }) {
  const [SearchDialog, setDialog] = useState<Dialog | null>(null)
  const [open, setOpen] = useState(false)

  const show = useCallback(() => {
    loadDialog().then((D) => {
      setDialog(() => D)
      setOpen(true)
    }).catch(() => undefined)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !typing(document.activeElement) && !document.querySelector('dialog[open]')) {
        e.preventDefault()
        show()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [show])

  const warm = () => void loadDialog().catch(() => undefined)
  return (
    <>
      <button type="button" className="pm-searchbtn" aria-haspopup="dialog" aria-keyshortcuts="/" onClick={show} onPointerEnter={warm} onFocus={warm}>
        <SearchIcon />
        <span className="pm-searchbtn__label">Search</span>
      </button>
      {SearchDialog ? <SearchDialog open={open} onClose={() => setOpen(false)} news={news} /> : null}
    </>
  )
}
