'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { LabProgram } from '../_kit/types'
import { localeFor } from './format'
import type { WalletRow } from './steps'

const TILTS = ['-1.4deg', '0.9deg', '-0.5deg', '1.2deg', '-0.9deg']

function formatAmount(raw: string, region: 'us' | 'in'): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9)
  return digits ? Number(digits).toLocaleString(localeFor(region)) : ''
}

type Props = {
  programs: LabProgram[]
  wallet: WalletRow[]
  onChange: (wallet: WalletRow[]) => void
  region: 'us' | 'in'
  autoFocus?: boolean
}

/** Balances as luggage tags, plus a searchable program list grouped card points / airline miles. */
export function WalletEditor({ programs, wallet, onChange, region, autoFocus }: Props) {
  const byId = useMemo(() => new Map(programs.map((p) => [p.id, p])), [programs])
  const amountRefs = useRef(new Map<string, HTMLInputElement>())
  const [focusId, setFocusId] = useState<string | null>(null)

  useEffect(() => {
    if (!focusId) return
    amountRefs.current.get(focusId)?.focus()
  }, [focusId])

  const rows = wallet.filter((row) => byId.has(row.program_id))

  return (
    <div>
      {rows.length > 0 && (
        <ul className="tags" aria-label="Your points">
          {rows.map((row, index) => {
            const program = byId.get(row.program_id)!
            return (
              <li key={row.program_id} className="tag" style={{ '--tilt': TILTS[index % TILTS.length] } as React.CSSProperties}>
                <span className="tag-string" aria-hidden />
                <div className="tag-body">
                  <span className="tag-hole" aria-hidden />
                  <span className="tag-stripe" aria-hidden style={{ background: program.color_hex ?? 'var(--ink-soft)' }} />
                  <p className="tag-name" id={`tag-${row.program_id}`}>
                    {program.short_name}
                  </p>
                  <p className="tag-kind">{program.kind === 'bank' ? 'Card points' : 'Airline miles'}</p>
                  <input
                    ref={(el) => {
                      if (el) amountRefs.current.set(row.program_id, el)
                      else amountRefs.current.delete(row.program_id)
                    }}
                    className="tag-amount"
                    aria-label="Points"
                    aria-describedby={`tag-${row.program_id}`}
                    inputMode="numeric"
                    placeholder="0"
                    value={row.amount}
                    onChange={(event) =>
                      onChange(wallet.map((r) => (r.program_id === row.program_id ? { ...r, amount: formatAmount(event.target.value, region) } : r)))
                    }
                  />
                  <button
                    type="button"
                    className="tag-remove"
                    aria-label={`Remove ${program.name}`}
                    onClick={() => onChange(wallet.filter((r) => r.program_id !== row.program_id))}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <ProgramPicker
        programs={programs.filter((p) => !rows.some((r) => r.program_id === p.id))}
        autoFocus={autoFocus && rows.length === 0}
        hasRows={rows.length > 0}
        onPick={(program) => {
          onChange([...rows, { program_id: program.id, amount: '' }])
          setFocusId(program.id)
        }}
      />
    </div>
  )
}

function ProgramPicker({
  programs,
  onPick,
  autoFocus,
  hasRows,
}: {
  programs: LabProgram[]
  onPick: (program: LabProgram) => void
  autoFocus?: boolean
  hasRows: boolean
}) {
  const id = useId()
  const listId = `${id}-list`
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? programs.filter((p) => p.name.toLowerCase().includes(q) || p.short_name.toLowerCase().includes(q)) : programs
    // Card points first: they are what transfers.
    return [...list.filter((p) => p.kind === 'bank'), ...list.filter((p) => p.kind === 'airline')]
  }, [programs, query])

  const groups: Array<{ label: string; items: LabProgram[] }> = [
    { label: 'Card points', items: matches.filter((p) => p.kind === 'bank') },
    { label: 'Airline miles', items: matches.filter((p) => p.kind === 'airline') },
  ].filter((g) => g.items.length > 0)

  function choose(program: LabProgram) {
    setQuery('')
    setOpen(false)
    setActive(0)
    onPick(program)
  }

  return (
    <div className="program-picker">
      <label htmlFor={id} className="field-label">
        Program
      </label>
      <input
        id={id}
        className="program-input"
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[active] ? `${id}-opt-${matches[active].id}` : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={hasRows ? '+ Add another: Amex, Citi, United…' : 'Chase, Amex, HDFC, United…'}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
          setActive(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
            setActive((i) => Math.min(matches.length - 1, i + 1))
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((i) => Math.max(0, i - 1))
          } else if (event.key === 'Enter' && open && matches[active]) {
            event.preventDefault()
            choose(matches[active])
          } else if (event.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {open && matches.length > 0 && (
        <div id={listId} role="listbox" aria-label="Card and airline suggestions" className="listbox">
          {groups.map((group) => (
            <div key={group.label} role="group" aria-label={group.label}>
              <p className="group-label" aria-hidden>
                {group.label}
              </p>
              {group.items.map((program) => {
                const index = matches.indexOf(program)
                return (
                  <div
                    key={program.id}
                    id={`${id}-opt-${program.id}`}
                    role="option"
                    aria-selected={index === active}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      choose(program)
                    }}
                    onMouseEnter={() => setActive(index)}
                  >
                    <span className="swatch" style={{ background: program.color_hex ?? 'var(--ink-soft)' }} aria-hidden />
                    <span>
                      <span className="block">{program.name}</span>
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
