'use client'

import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { showToast } from '@/components/ui/Toast'
import { addDays } from '@/lib/money/dates'
import type { MoneyState } from '@/lib/money/money-state'
import { CATEGORIES, type CategoryId } from '@/lib/money/payees'
import { readQuick, typedKey } from '@/lib/money/quick-add'
import type { RegionId } from '@/lib/money/region'
import { CategoryIcon } from './look'
import { useRegion, useWords, type Words } from './region'

export type ChangeMoney = (next: (s: MoneyState) => MoneyState) => void

export const dayWord = (day: string, today: string, write: Words): string => (day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : write.dayShort(day))

const TRY: Record<RegionId, string[]> = { in: ['450 lunch', '1.2k shoes yesterday', '80 auto'], us: ['14 lunch', '85 shoes yesterday', '6.50 coffee'] }

/** One line that takes a payment the way people say it, or a bank's text message pasted in. It shows what it understood before anything is added. */
export function QuickAdd({ state, today, onChange, onAdded, focus = false }: { state: MoneyState; today: string; onChange: ChangeMoney; onAdded?(): void; focus?: boolean }) {
  const write = useWords()
  const region = useRegion().id
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<CategoryId | null>(null)
  const draft = useMemo(() => readQuick(text, today, state.categories, region), [text, today, state.categories, region])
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
    showToast({ text: `Added ${write.rupees(Math.abs(item.amount))}, ${item.name}.`, action: { label: 'Undo', onClick: () => onChange((s) => ({ ...s, typed: s.typed.filter((t) => t.id !== item.id) })) } })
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
        placeholder={TRY[region][0]}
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
            <span className="mq__what"><strong>{draft.name}</strong><span>{dayWord(draft.date, today, write)}, <select className="mq__kind" aria-label="What kind it is" value={category} onChange={(e) => setPicked(e.target.value as CategoryId)}>{kinds.map((c) => <option key={c.id} value={c.id}>{write.category(c.id)}</option>)}</select></span></span>
            <strong className="mq__amt">{draft.amount > 0 ? '+' : ''}{write.rupees(Math.abs(draft.amount))}</strong>
            <button className="pm-btn pm-btn--sm">Add</button>
          </>
        ) : text.trim() ? <p>Add an amount, such as “{text.trim().slice(0, 24)} {region === 'us' ? 25 : 250}”.</p> : (
          <div className="mq__try">
            <div className="pm-chips">{TRY[region].map((t) => <button key={t} type="button" className="mq__eg" onClick={() => { type(t); field.current?.focus() }}>{t}</button>)}</div>
            <p>Or paste your bank’s text message.</p>
          </div>
        )}
      </div>
    </form>
  )
}
