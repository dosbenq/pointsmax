'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { ArrowIcon, MenuIcon } from './icons'

/**
 * Below 64rem the header's sections fold into this: a "Menu" button that
 * opens a sheet under the header with one row per section. It closes on a
 * choice, on Escape, on a tap outside and when the page changes.
 */
export function MobileMenu({ items, current }: { items: readonly { href: string; label: string }[]; current: string | null }) {
  const [openOn, setOpenOn] = useState<string | null>(null)
  const path = usePathname()
  const open = openOn !== null && openOn === path
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenOn(null)
        button.current?.focus()
      }
    }
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpenOn(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  return (
    <div className="pm-menu" ref={root}>
      <button ref={button} type="button" className="pm-menu__btn" aria-expanded={open} aria-controls={id} onClick={() => setOpenOn(open ? null : path)}>
        <MenuIcon open={open} />
        <span>Menu</span>
      </button>
      <div id={id} className="pm-menu__sheet" hidden={!open}>
        <nav aria-label="Sections">
          <ul>
            {items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="pm-menu__link" aria-current={current === item.href ? 'page' : undefined} onClick={() => setOpenOn(null)}>
                  <span>{item.label}</span>
                  <ArrowIcon />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}
