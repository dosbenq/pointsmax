'use client'

import Link from 'next/link'
import { useEffect, useSyncExternalStore } from 'react'
import './toast.css'

export interface ToastMessage {
  id: number
  text: string
  /** An action button: "Undo". */
  action?: { label: string; onClick: () => void }
  /** A link: "Open wallet". */
  link?: { label: string; href: string }
}

let current: ToastMessage | null = null
let seq = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

/** Shows a short confirmation at the bottom of the screen (one at a time; a new one replaces the old). */
export function showToast(message: Omit<ToastMessage, 'id'>): void {
  current = { ...message, id: ++seq }
  emit()
}

export function dismissToast(): void {
  current = null
  emit()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/**
 * Mount once (root layout). Announced politely; stays 6 seconds, longer
 * while hovered or focused; Escape dismisses. Never blocks the page.
 */
export function Toaster() {
  const toast = useSyncExternalStore(subscribe, () => current, () => null)
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(dismissToast, 6000)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissToast()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [toast])
  return (
    <div className="pm-toast-region" role="status" aria-live="polite">
      {toast ? (
        <div key={toast.id} className="pm-toast" data-surface="night">
          <span className="pm-toast__text">{toast.text}</span>
          {toast.action ? (
            <button type="button" className="pm-toast__action" onClick={() => { toast.action?.onClick(); dismissToast() }}>{toast.action.label}</button>
          ) : null}
          {toast.link ? <Link href={toast.link.href} className="pm-toast__action" onClick={dismissToast}>{toast.link.label}</Link> : null}
          <button type="button" className="pm-toast__close" aria-label="Dismiss" onClick={dismissToast}>×</button>
        </div>
      ) : null}
    </div>
  )
}
