'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { todayHere } from '@/lib/money/dates'
import type { MoneyState } from '@/lib/money/money-state'
import { useMoney } from '@/lib/money/money-store'
import { Line } from './look'
import { QuickAdd, type ChangeMoney } from './QuickAdd'
import { useHideAmounts } from './use-hidden'

export type MoneyPage = 'home' | 'portfolio' | 'spending' | 'travel' | 'worth' | 'calculators' | 'cards'

interface Entry {
  id: MoneyPage
  href: string
  name: string
  icon: string
  tool?: boolean
  /** Has its own place on the phone's bar; the rest are under "More". */
  bar?: boolean
}

const PAGES: Entry[] = [
  { id: 'home', href: '/money', name: 'Overview', bar: true, icon: 'M4 11l8-7 8 7M6 9.5V20h12V9.5' },
  { id: 'spending', href: '/money/spending', name: 'Spending', bar: true, icon: 'M5 20v-8M12 20V5M19 20v-5' },
  { id: 'travel', href: '/money/travel', name: 'Travel', icon: 'M3 13l18-8-6 15-3.5-6L3 13zM11.5 14L21 5' },
  { id: 'portfolio', href: '/money/portfolio', name: 'Portfolio', icon: 'M4 18l5.5-6 4 3.5L20 8M15 8h5v5' },
  { id: 'worth', href: '/money/worth', name: 'Net worth', bar: true, icon: 'M12 4a8 8 0 1 0 8 8h-8V4zM15 3.5A8 8 0 0 1 20.5 9H15V3.5z' },
  { id: 'calculators', href: '/money/calculators', name: 'Calculators', tool: true, icon: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01' },
  { id: 'cards', href: '/money/cards', name: 'Card rewards', tool: true, icon: 'M3 6h18v12H3zM3 10h18M7 14.5h4' },
]

const EYE = (hidden: boolean) => `M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z${hidden ? 'M4 20L20 4' : ''}`

/** A sheet from the bottom of a phone, a small window elsewhere. Escape, the cross and a tap outside close it. */
function Sheet({ title, open, onClose, children }: { title: string; open: boolean; onClose(): void; children: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = box.current
    if (open && el && !el.open) el.showModal()
    if (!open && el?.open) el.close()
  }, [open])
  return (
    <dialog ref={box} className="mo-sheet" aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      {open ? (
        <div className="mo-sheet__in">
          <div className="mo-sheet__top"><h2 className="pm-h3">{title}</h2><button type="button" aria-label="Close" onClick={onClose}><Line d="M6 6l12 12M18 6L6 18" size={20} /></button></div>
          {children}
        </div>
      ) : null}
    </dialog>
  )
}

/**
 * The way between the money pages: pills under the header, or on a phone a bar
 * at the bottom, where a thumb is. Both can add a payment and hide every
 * amount from any page. The example stays the example.
 */
export function MoneyNav({ page, example, amounts = true, state, onChange }: { page: MoneyPage; example: boolean; /** There are amounts of the visitor's own to hide. */ amounts?: boolean; /** What "Add" adds to, when it is not the visitor's own store. */ state?: MoneyState; onChange?: ChangeMoney }) {
  const [hidden, toggle] = useHideAmounts()
  const { state: own, store } = useMoney()
  const [open, setOpen] = useState<'add' | 'more' | null>(null)
  const row = useRef<HTMLDivElement>(null)
  // The row can be wider than a small window: the page being read is brought into it.
  useEffect(() => {
    const el = row.current
    const on = el?.querySelector<HTMLElement>('[aria-current]')
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2
  }, [page])
  const to = (p: Entry) => `${p.href}${example ? '?example=1' : ''}`
  const here = (p: Entry) => (p.id === page ? 'page' as const : undefined)
  // An example shown by a page that does not hand it over cannot be added to.
  const canAdd = !example || (state !== undefined && onChange !== undefined)
  const rest = PAGES.filter((p) => !p.bar)
  const close = () => setOpen(null)
  return (
    <>
      <nav className="mo-nav" aria-label="Your money">
        <div className="mo-nav__row" ref={row}>
          {PAGES.map((p) => <Link key={p.id} href={to(p)} data-tool={p.tool ? '' : undefined} aria-current={here(p)}>{p.name}</Link>)}
        </div>
        <div className="mo-nav__acts">
          {amounts ? <button type="button" className="mo-eye" aria-pressed={hidden} onClick={toggle}><Line d={EYE(hidden)} /><span>Hide amounts</span></button> : null}
          {canAdd ? <button type="button" className="mo-nav__add" onClick={() => setOpen('add')}><Line d="M12 5v14M5 12h14" /><span>Add a payment</span></button> : null}
        </div>
      </nav>
      <nav className="mo-tabs" aria-label="Your money, at the bottom">
        {PAGES.filter((p) => p.bar).slice(0, 2).map((p) => <Link key={p.id} href={to(p)} aria-current={here(p)}><Line d={p.icon} size={22} />{p.name}</Link>)}
        {canAdd ? <button type="button" className="mo-tabs__add" aria-label="Add a payment" onClick={() => setOpen('add')}><Line d="M12 5v14M5 12h14" size={24} /></button> : null}
        {PAGES.filter((p) => p.bar).slice(2).map((p) => <Link key={p.id} href={to(p)} aria-current={here(p)}><Line d={p.icon} size={22} />{p.name}</Link>)}
        <button type="button" aria-haspopup="dialog" data-on={rest.some((p) => p.id === page) ? '' : undefined} onClick={() => setOpen('more')}><Line d="M5 7h14M5 12h14M5 17h14" size={22} />{rest.find((p) => p.id === page)?.name ?? 'More'}</button>
      </nav>
      <Sheet title="Add a payment" open={open === 'add'} onClose={close}><QuickAdd state={state ?? own} today={todayHere()} onChange={onChange ?? ((next) => store.set(next))} onAdded={close} focus /></Sheet>
      <Sheet title="More" open={open === 'more'} onClose={close}>
        <ul className="mo-more">
          {rest.map((p) => <li key={p.id}><Link href={to(p)} aria-current={here(p)} onClick={close}><Line d={p.icon} size={22} />{p.name}</Link></li>)}
          {amounts ? <li><button type="button" aria-pressed={hidden} onClick={toggle}><Line d={EYE(hidden)} size={22} />{hidden ? 'Show amounts' : 'Hide amounts'}</button></li> : null}
        </ul>
      </Sheet>
    </>
  )
}
