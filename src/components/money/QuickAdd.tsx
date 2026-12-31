'use client'

import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { showToast } from '@/components/ui/Toast'
import { addDays, monthShort } from '@/lib/money/dates'
import type { MoneyState } from '@/lib/money/money-state'
import { CATEGORIES, categoryOf, type CategoryId } from '@/lib/money/payees'
import { readQuick, typedKey } from '@/lib/money/quick-add'
import { rupees } from './amount'
import { CategoryIcon } from './look'

export type ChangeMoney = (next: (s: MoneyState) => MoneyState) => void

export const dayWord = (day: string, today: string): string => (day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : `${Number(day.slice(8))} ${monthShort(day)}`)

const TRY = ['450 lunch', '1.2k shoes yesterday', '80 auto']

/** One line that takes a payment the way people say it, or a bank's text message pasted in. It shows what it understood before anything is added. */
export function QuickAdd({ state, today, onChange, onAdded, focus = false }: { state: MoneyState; today: string; onChange: ChangeMoney; onAdded?(): void; focus?: boolean }) {
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<CategoryId | null>(null)
  const draft = useMemo(() => readQuick(text, today, state.categories), [text, today, state.categories])
  const category = draft ? (picked ?? draft.category) : null
  const type = (t: string) => {
    setText(t)
    setPicked(null)
  }
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!draft || !category) return
    const item = { id: crypto.randomUUID(), date: draft.date, name: draft.name, amount: draft.amount, category }
    // A kind the visitor corrected is remembered for that place.
    const learn = picked && picked !== draft.category && draft.name !== 'Payment' && draft.name !== 'Money in' ? { [typedKey(draft.name, draft.amount)]: picked } : {}
    onChange((s) => ({ ...s, typed: [...s.typed, item], categories: { ...s.categories, ...learn } }))
    showToast({ text: `Added ${rupees(Math.abs(item.amount))}, ${item.name}.`, action: { label: 'Undo', onClick: () => onChange((s) => ({ ...s, typed: s.typed.filter((t) => t.id !== item.id) })) } })
    type('')
    field.current?.focus()
    onAdded?.()
  }
  const kinds = CATEGORIES.filter((c) => (draft && draft.amount > 0 ? c.group === 'in' : c.group !== 'in' && c.group !== 'moved'))
  return (
    <form className="mq" onSubmit={add}>
      <label className="pm-fieldlabel" htmlFor={id}>What did you pay for?</label>
      <input
        ref={field}
        id={id}
        className="pm-input mq__field"
        autoComplete="off"
        autoFocus={focus}
        enterKeyHint="done"
        placeholder="450 lunch"
        aria-describedby={`${id}-say`}
        value={text}
        onChange={(e) => type(e.target.value)}
        onPaste={(e) => {
          // A field drops line breaks, which would run a message's words together.
          const pasted = e.clipboardData.getData('text')
          if (!/\n/.test(pasted)) return
          e.preventDefault()
          type(pasted.replace(/\s+/g, ' ').trim())
        }}
      />
      <div id={`${id}-say`} className="mq__say">
        {draft && category ? (
          <>
            <CategoryIcon id={category} />
            <span className="mq__what"><strong>{draft.name}</strong><span>{dayWord(draft.date, today)}, <select className="mq__kind" aria-label="What kind it is" value={category} onChange={(e) => setPicked(e.target.value as CategoryId)}>{kinds.map((c) => <option key={c.id} value={c.id}>{categoryOf(c.id).name}</option>)}</select></span></span>
            <strong className="mq__amt">{draft.amount > 0 ? '+' : ''}{rupees(Math.abs(draft.amount))}</strong>
            <button className="pm-btn pm-btn--sm">Add</button>
          </>
        ) : text.trim() ? <p>Add an amount, such as “{text.trim().slice(0, 24)} 250”.</p> : (
          <div className="mq__try">
            <div className="pm-chips">{TRY.map((t) => <button key={t} type="button" className="mq__eg" onClick={() => { type(t); field.current?.focus() }}>{t}</button>)}</div>
            <p>Or paste the text message your bank sent. Start with + for money that came in.</p>
          </div>
        )}
      </div>
    </form>
  )
}
