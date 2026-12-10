'use client'

import Link from 'next/link'
import { useId, useMemo, useState } from 'react'
import type { GuideImage } from '@/lib/guide/images'
import { Photo } from './Photo'
import { TierTag } from './TierTag'
import type { RateTier } from '@/lib/guide/model'

export interface ProgramEntry {
  slug: string
  name: string
  operator: string
  alliance: string | null
  kind: 'airline' | 'hotel'
  aliases: string[]
  cards: number
  banks: number
  /** "best confirmed rate 1 : 4", "best reported rate 2 : 1" or "sources disagree on the rate". */
  best: string
  bestTier: RateTier | null
  image: GuideImage
}

function matches(p: ProgramEntry, q: string) {
  const hay = [p.name, p.operator, p.alliance ?? '', ...p.aliases].join(' ').toLowerCase()
  return q.split(/\s+/).every((word) => hay.includes(word))
}

function ProgramLine({ program }: { program: ProgramEntry }) {
  return (
    <Link href={`/programs/${program.slug}`} className="group grid grid-cols-[4.5rem_1fr_auto] items-center gap-4 py-3.5 sm:grid-cols-[5.5rem_1fr_auto] sm:gap-5">
      <Photo image={program.image} sizes="88px" className="aspect-[4/3]" />
      <span className="min-w-0">
        <span className="block font-display text-[1.1875rem] leading-snug text-g-ink group-hover:text-g-accent-deep">{program.name}</span>
        <span className="mt-0.5 block font-text text-[0.8125rem] text-g-ink-muted">
          {program.cards} {program.cards === 1 ? 'card' : 'cards'} from {program.banks} {program.banks === 1 ? 'bank' : 'banks'} · {program.best}
          {program.bestTier ? <TierTag tier={program.bestTier} /> : null}
        </span>
      </span>
      <span aria-hidden className="font-text text-g-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-g-accent">→</span>
    </Link>
  )
}

/** Airline and hotel programmes, with a search box that filters as you type. */
export function ProgramFinder({ programs }: { programs: ProgramEntry[] }) {
  const [query, setQuery] = useState('')
  const inputId = useId()
  const q = query.trim().toLowerCase()
  const filtered = useMemo(() => (q ? programs.filter((p) => matches(p, q)) : programs), [programs, q])
  const groups = [
    { kind: 'airline' as const, id: 'airlines', title: 'Airlines' },
    { kind: 'hotel' as const, id: 'hotels', title: 'Hotels' },
  ]

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-g-rule pb-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-sm">
          <label htmlFor={inputId} className="sr-only">Find a programme</label>
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find an airline or hotel, e.g. Qatar, Marriott"
            autoComplete="off"
            className="h-12 w-full rounded-full border border-g-rule-strong bg-white/70 px-5 font-text text-[0.9375rem] text-g-ink placeholder:text-g-ink-muted focus:border-g-ink focus:outline-none"
          />
        </div>
        <p aria-live="polite" className="font-text text-[0.8125rem] text-g-ink-muted">
          {q
            ? filtered.length === 0 ? `No programme matches “${query.trim()}”.` : `${filtered.length} of ${programs.length} programmes match.`
            : `${programs.filter((p) => p.kind === 'airline').length} airline and ${programs.filter((p) => p.kind === 'hotel').length} hotel programmes.`}
        </p>
      </div>
      <div className="mt-10 space-y-14 md:mt-12">
        {groups.map((g) => {
          const list = filtered.filter((p) => p.kind === g.kind)
          if (list.length === 0) return null
          return (
            <section key={g.kind} id={g.id} aria-labelledby={`${g.id}-h`} className="scroll-mt-8">
              <h2 id={`${g.id}-h`} className="border-t border-g-ink pt-5 font-display text-g-h2 text-g-ink">
                {g.title} <span className="font-text text-[0.9375rem] text-g-ink-muted">{list.length}</span>
              </h2>
              <ul className="mt-4 grid gap-x-10 md:grid-cols-2">
                {list.map((p) => <li key={p.slug} className="border-b border-g-rule"><ProgramLine program={p} /></li>)}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
