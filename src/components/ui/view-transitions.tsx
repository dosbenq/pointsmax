'use client'

// Shared-element page transitions with the View Transitions API, progressively
// enhanced. A card (or programme emblem) carries the same view-transition-name
// on the list page and on its own page; TransitionLink starts a transition
// around the client-side navigation, and the browser morphs the element from
// one place to the other. Without support (or with reduced motion) it is a
// plain Next.js navigation. Full page loads cross-fade through
// `@view-transition { navigation: auto }` in src/styles/base.css.
//
// Rules: a name must be unique on a page at the moment of the transition, so
// name only the primary instance of a card on a list (not a second copy in
// another section), and use vtName() so both pages build the same name.

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, type ComponentProps, type MouseEvent } from 'react'

export { vtName, vtStyle, type TransitionKind } from './vt-names'

type ViewTransition = { finished: Promise<void>; ready: Promise<void>; updateCallbackDone: Promise<void> }
type ViewTransitionDocument = Document & { startViewTransition?: (cb: () => Promise<void> | void) => ViewTransition }

let settle: (() => void) | null = null

/** True when this browser can and should run a view transition. */
export function canTransition(): boolean {
  if (typeof document === 'undefined') return false
  if (!(document as ViewTransitionDocument).startViewTransition) return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Runs `navigate` inside a view transition and waits for the new route to
 * render (signalled by RouteChangeSignal) before the browser animates.
 */
export function transitionTo(navigate: () => void): void {
  if (!canTransition()) {
    navigate()
    return
  }
  const t = (document as ViewTransitionDocument).startViewTransition?.(() => new Promise<void>((resolve) => {
    settle = resolve
    navigate()
    // Never hold the page: give up waiting after a moment.
    window.setTimeout(resolve, 900)
  }))
  // A transition skipped by a newer one (a second click mid-flight) is not an error: the navigation still happens.
  if (t) for (const p of [t.finished, t.ready, t.updateCallbackDone]) p?.catch(() => {})
}

/** Mount once (in the root layout): tells a pending transition that the new route has rendered. */
export function RouteChangeSignal() {
  const pathname = usePathname()
  useEffect(() => {
    if (!settle) return
    const done = settle
    settle = null
    // Wait one frame so the new page's named elements are laid out.
    requestAnimationFrame(() => done())
  }, [pathname])
  return null
}

/**
 * next/link that navigates inside a view transition. Modified clicks
 * (new tab, download), hash links and same-page links behave as usual.
 */
export function TransitionLink({ href, onClick, ...rest }: ComponentProps<typeof Link>) {
  const router = useRouter()
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (rest.target && rest.target !== '_self') return
    const url = typeof href === 'string' ? href : href.pathname ?? ''
    if (!url.startsWith('/') || url.startsWith('/#') || url === window.location.pathname) return
    if (!canTransition()) return
    e.preventDefault()
    transitionTo(() => router.push(url, { scroll: rest.scroll ?? true }))
  }
  return <Link href={href} onClick={handle} {...rest} />
}
