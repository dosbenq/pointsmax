import Link from 'next/link'
import { TransitionLink } from '../ui/view-transitions'
import { formatDate, ratioText } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { programImage } from '@/lib/guide/images'
import { cardSummary, programmeSummary } from '@/lib/guide/views'
import type { ClientCard, ClientProgramme } from '@/lib/guide/calc'
import { CardObject } from '../ui/CardObject'
import { StatusMark } from '../ui/StatusMark'
import type { BankEntry, CardEntry } from './CardFinder'
import { Photo } from './Photo'
import type { ProgramEntry } from './ProgramFinder'

/** One card for the card lists: counts, best rate and tier, change date and status, from the engine's views. */
export function cardEntry(card: ClientCard): CardEntry {
  const s = cardSummary(data, card.slug)
  return {
    card,
    programmes: s.programmes,
    best: s.best ? `best rate ${ratioText(s.best.ratio)}` : null,
    bestTier: s.best?.tier ?? null,
    change: s.change ? `rates change ${formatDate(s.change)}` : null,
    status: card.status?.text ?? null,
    statusTier: card.status?.tier ?? null,
  }
}

/** Banks with their cards, ready for the card finder. */
export function bankEntries(): BankEntry[] {
  return data.banks.map((b) => ({ slug: b.slug, name: b.name, cards: data.cards.filter((c) => c.bank === b.slug).map(cardEntry) }))
}

export function programEntry(program: ClientProgramme): ProgramEntry {
  const s = programmeSummary(data, program.slug)
  return {
    slug: program.slug,
    name: program.name,
    operator: program.operator,
    alliance: program.alliance,
    kind: program.kind,
    cards: s.cards,
    banks: s.banks,
    best: s.best ? `best rate ${ratioText(s.best.ratio)}` : 'no confirmed rate',
    bestTier: s.best?.tier ?? null,
    image: programImage(program),
  }
}

/** The cards people actually hold, for the home page. */
export function FeaturedCards({ limit = 9 }: { limit?: number }) {
  const cards = data.cards.filter((c) => c.featured).slice(0, limit).map(cardEntry)
  return (
    <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((e) => (
        <li key={e.card.slug} className="border-b border-rule">
          <TransitionLink href={`/cards/${e.card.slug}`} className="pm-co-host group flex min-h-[5.25rem] items-center gap-4 py-4">
            <CardObject card={e.card} size="sm" transitionName />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[1.1875rem] leading-snug text-fg group-hover:text-accent">{e.card.name}</span>
              <span className="mt-1 block text-[0.8125rem] text-fg-muted">
                {e.programmes} {e.programmes === 1 ? 'programme' : 'programmes'}{e.best ? <> · {e.best}</> : null} <StatusMark tier={e.bestTier} compact />
                {e.change ? <span className="text-accent"> · {e.change}</span> : null}
              </span>
            </span>
            <span aria-hidden className="text-fg-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent">→</span>
          </TransitionLink>
        </li>
      ))}
    </ul>
  )
}

/** The programmes the most cards reach, as photo tiles, for the home page. */
export function TopPrograms({ limit = 8 }: { limit?: number }) {
  const entries = data.programmes.map(programEntry).sort((a, b) => b.cards - a.cards || a.name.localeCompare(b.name)).slice(0, limit)
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:gap-x-8 lg:grid-cols-4">
      {entries.map((p) => (
        <li key={p.slug}>
          <Link href={`/programs/${p.slug}`} className="group block">
            <Photo image={p.image} sizes="(min-width: 1024px) 22vw, 45vw" className="aspect-[4/3] rounded-[var(--pm-r-sm)]" imgClassName="transition-transform duration-700 group-hover:scale-[1.03]" />
            <span className="mt-3 block font-display text-[1.125rem] leading-snug text-fg group-hover:text-accent">{p.name}</span>
            <span className="mt-1 block text-[0.8125rem] text-fg-muted">{p.cards} cards · {p.best} <StatusMark tier={p.bestTier} compact /></span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
