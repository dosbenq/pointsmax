'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { Search, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { LabProgram } from '../_kit/types'
import { compactNumber, formatNumber, inkOn, programColor, type Region } from './format'
import { useMediaQuery } from './hooks'

const MAX_POINTS = 100_000_000
const QUICK_ADD = [10_000, 25_000, 50_000, 100_000]

type Props = {
  programs: LabProgram[]
  /** Programs already in the wallet (hidden from the list unless editing them). */
  taken: Set<string>
  region: Region
  editing: { program_id: string; amount: number } | null
  onSave: (programId: string, amount: number) => void
  onRemove: (programId: string) => void
  onClose: () => void
}

/** Bottom sheet (phone) / dialog (desktop) to add or edit one balance. Mount with a fresh key per opening. */
export function AddPointsSheet({ programs, taken, region, editing, onSave, onRemove, onClose }: Props) {
  const reduce = useReducedMotion()
  const desktop = useMediaQuery('(min-width: 768px)')
  const titleId = useId()
  const listId = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  const amountRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [pickedId, setPickedId] = useState<string | null>(editing?.program_id ?? null)
  const [digits, setDigits] = useState(editing ? String(editing.amount) : '')
  const picked = programs.find((p) => p.id === pickedId) ?? null

  const options = useMemo(() => {
    const q = query.trim().toLowerCase()
    const available = programs.filter((p) => !taken.has(p.id) || p.id === editing?.program_id)
    const matching = q ? available.filter((p) => p.name.toLowerCase().includes(q) || p.short_name.toLowerCase().includes(q)) : available
    // Card points first: they are what transfers.
    return [...matching.filter((p) => p.kind === 'bank'), ...matching.filter((p) => p.kind === 'airline')]
  }, [programs, taken, editing, query])

  useEffect(() => {
    const target = picked ? amountRef.current : searchRef.current
    const timer = setTimeout(() => target?.focus(), 60)
    return () => clearTimeout(timer)
  }, [picked])

  const amount = Math.min(MAX_POINTS, Number(digits || '0'))
  const canSave = Boolean(picked) && amount > 0

  function pick(program: LabProgram) {
    setPickedId(program.id)
  }

  function save(event?: React.FormEvent) {
    event?.preventDefault()
    if (picked && amount > 0) onSave(picked.id, amount)
  }

  function onListKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => Math.min(i + 1, options.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (options[active]) pick(options[active])
    }
  }

  const color = programColor(picked?.color_hex)
  let lastKind: LabProgram['kind'] | null = null

  return (
    <>
      <motion.div
        className="f-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        aria-hidden
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="f-sheet"
        initial={reduce ? { opacity: 0 } : desktop ? { opacity: 0, scale: 0.94, x: '-50%', y: '-46%' } : { y: '100%' }}
        animate={desktop ? { opacity: 1, scale: 1, x: '-50%', y: '-50%' } : { y: 0, opacity: 1 }}
        exit={reduce ? { opacity: 0 } : desktop ? { opacity: 0, scale: 0.96, x: '-50%', y: '-48%' } : { y: '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose()
        }}
      >
        <div className="f-grabber" aria-hidden />
        <button type="button" className="f-icon-btn f-sheet-close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
        <h2 id={titleId}>{editing ? 'Edit balance' : picked ? 'How many?' : 'Add points'}</h2>

        {!picked ? (
          <>
            <div className="f-search">
              <Search size={16} aria-hidden />
              <label htmlFor={`${listId}-q`} className="f-sr">Program</label>
              <input
                id={`${listId}-q`}
                ref={searchRef}
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={options[active] ? `${listId}-${options[active].id}` : undefined}
                placeholder="Chase, Amex, United…"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActive(0)
                }}
                onKeyDown={onListKey}
                autoComplete="off"
              />
            </div>
            <ul id={listId} role="listbox" aria-label="Programs" className="f-program-list">
              {options.length === 0 && <li className="f-option">No program matches “{query}”.</li>}
              {options.map((program, index) => {
                const header = program.kind !== lastKind
                lastKind = program.kind
                return (
                  <li key={program.id} role="presentation">
                    {header && <div className="f-option-group" aria-hidden>{program.kind === 'bank' ? 'Card points' : 'Airline miles'}</div>}
                    <div
                      id={`${listId}-${program.id}`}
                      role="option"
                      aria-selected={index === active}
                      className="f-option"
                      onMouseEnter={() => setActive(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(program)}
                    >
                      <span className="f-dot" style={{ background: programColor(program.color_hex) }} aria-hidden />
                      <span>{program.name}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <form onSubmit={save}>
            <div className="f-picked" style={{ ['--card' as string]: color, ['--card-ink' as string]: inkOn(color) }}>
              <span className="f-dot" style={{ background: 'rgba(255,255,255,0.85)' }} aria-hidden />
              <strong>{picked.name}</strong>
              {!editing && (
                <button type="button" onClick={() => setPickedId(null)}>
                  Change
                </button>
              )}
            </div>
            <div className="f-amount">
              <label htmlFor={`${listId}-amount`}>Points</label>
              <input
                id={`${listId}-amount`}
                ref={amountRef}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={digits ? formatNumber(Number(digits), region) : ''}
                onChange={(event) => setDigits(event.target.value.replace(/[^\d]/g, '').slice(0, 9))}
              />
              <div className="f-quick">
                {QUICK_ADD.map((n) => (
                  <button key={n} type="button" onClick={() => setDigits(String(Math.min(MAX_POINTS, amount + n)))}>
                    +{compactNumber(n, region)}
                  </button>
                ))}
              </div>
            </div>
            <div className="f-sheet-actions">
              {editing && (
                <button type="button" className="f-ghost-btn" onClick={() => onRemove(editing.program_id)}>
                  Remove
                </button>
              )}
              <button type="submit" className="f-cta" disabled={!canSave}>
                {editing ? 'Save' : 'Add to wallet'}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </>
  )
}
