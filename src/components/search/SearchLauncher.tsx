'use client'

import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import type { GuideEntry } from './search-index'
import type { SearchPaletteProps } from './SearchPalette'
import './launcher.css'

type Palette = ComponentType<SearchPaletteProps>

let loading: Promise<Palette> | null = null
/** The palette (and the data bundle it searches) loads on first use, never with the page. */
function loadPalette(): Promise<Palette> {
  loading ??= import('./SearchPalette').then((m) => m.SearchPalette).catch((e: unknown) => {
    loading = null
    throw e
  })
  return loading
}

function editable(el: Element | null): boolean {
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable
}

/**
 * The search button in the header, and the keyboard shortcuts: "/" (when
 * not typing in a field) and Cmd/Ctrl+K anywhere. The dialog returns focus
 * to where it was when it closes.
 */
export function SearchLauncher({ guides }: { guides: GuideEntry[] }) {
  const [Palette, setPalette] = useState<Palette | null>(null)
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  const show = useCallback(() => {
    loadPalette().then((P) => {
      setPalette(() => P)
      setOpen(true)
    })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !e.altKey) {
        e.preventDefault()
        show()
      } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !editable(document.activeElement) && !document.querySelector('dialog[open]')) {
        e.preventDefault()
        show()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [show])

  return (
    <>
      <button
        ref={button}
        type="button"
        className="pm-search-btn"
        aria-label="Search"
        aria-haspopup="dialog"
        aria-keyshortcuts="/ Control+K Meta+K"
        onClick={show}
        onPointerEnter={() => loadPalette().catch(() => undefined)}
        onFocus={() => loadPalette().catch(() => undefined)}
      >
        <svg aria-hidden viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="8.6" cy="8.6" r="5.6" /><path d="m13 13 4.2 4.2" strokeLinecap="round" /></svg>
        <span className="pm-search-btn__label">Search</span>
        <kbd aria-hidden className="pm-search-btn__kbd">/</kbd>
      </button>
      {Palette ? (
        <Palette
          open={open}
          guides={guides}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}
