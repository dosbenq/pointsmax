import Link from 'next/link'
import { bestByTier, bestRateLabel, formatDate, isAhead, noticesForCard, transfersForCard, transfersForProgram } from '@/lib/guide/model'
import { programImage } from '@/lib/guide/images'
import type { Card, GuideModel, Program } from '@/lib/guide/types'
import { CardArt } from './CardArt'
import { TierTag } from './TierTag'
import type { BankEntry, CardEntry } from './CardFinder'
import { Photo } from './Photo'
import type { ProgramEntry } from './ProgramFinder'

function cardEntry(model: GuideModel, card: Card): CardEntry {
  const transfers = transfersForCard(model, card.slug)
  const best = bestByTier(transfers)
  return {
    slug: card.slug,
    name: card.name,
    bank: card.bank,
    bankSlug: card.bankSlug,
    art: card.art,
    featured: card.featured,
    programmes: new Set(transfers.map((t) => t.programSlug)).size,
    best: best ? bestRateLabel(best) : null,
    bestTier: best?.tier ?? null,
    none: transfers.length === 0 ? card.notes : null,
    status: card.status?.short ?? null,
    change: (() => {
      const next = noticesForCard(model, card.slug).find((n) => n.kind === 'transfer')
      return next ? `rates ${isAhead(next.effective) ? 'change' : 'changed'} ${formatDate(next.effective)}` : null
    })(),
  }
}

/** Banks with their cards, ready for the card finder. */
export function bankEntries(model: GuideModel): BankEntry[] {
  return model.banks.map((b) => ({
    slug: b.slug,
    name: b.name,
    summary: b.summary,
    checked: formatDate(b.checkedOn),
    cards: model.cards.filter((c) => c.bankSlug === b.slug).map((c) => cardEntry(model, c)),
  }))
}

export function programEntry(model: GuideModel, program: Program): ProgramEntry {
  const transfers = transfersForProgram(model, program.slug)
  const best = bestByTier(transfers)
  return {
    slug: program.slug,
    name: program.name,
    operator: program.operator,
    alliance: program.alliance,
    kind: program.kind,
    aliases: program.aliases,
    cards: new Set(transfers.map((t) => t.cardSlug)).size,
    banks: new Set(transfers.map((t) => t.bankSlug)).size,
    best: best ? bestRateLabel(best) : 'sources disagree on the rate',
    bestTier: best?.tier ?? null,
    image: programImage(program),
  }
}

/** The cards people actually hold, for the home page. */
export function FeaturedCards({ model, limit = 9 }: { model: GuideModel; limit?: number }) {
  const cards = model.cards.filter((c) => c.featured).slice(0, limit).map((c) => cardEntry(model, c))
  return (
    <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => (
        <li key={card.slug} className="border-b border-g-rule">
          <Link href={`/cards/${card.slug}`} className="group flex min-h-[5.25rem] items-center gap-4 py-4">
            <CardArt card={card} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[1.1875rem] leading-snug text-g-ink group-hover:text-g-accent-deep">{card.name}</span>
              <span className="mt-1 block font-text text-[0.8125rem] text-g-ink-muted">
                {card.programmes} {card.programmes === 1 ? 'programme' : 'programmes'}{card.best ? <> · {card.best}</> : null}
                {card.bestTier ? <TierTag tier={card.bestTier} /> : null}
                {card.change ? <span className="text-g-accent-deep"> · {card.change}</span> : null}
                {card.status ? <span> · {card.status}</span> : null}
              </span>
            </span>
            <span aria-hidden className="font-text text-g-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-g-accent">→</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** The programmes the most cards reach, as photo tiles, for the home page. */
export function TopPrograms({ model, limit = 8 }: { model: GuideModel; limit?: number }) {
  const entries = model.programs.map((p) => programEntry(model, p))
    .sort((a, b) => b.cards - a.cards || a.name.localeCompare(b.name))
    .slice(0, limit)
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:gap-x-8 lg:grid-cols-4">
      {entries.map((p) => (
        <li key={p.slug}>
          <Link href={`/programs/${p.slug}`} className="group block">
            <Photo image={p.image} sizes="(min-width: 1024px) 22vw, 45vw" className="aspect-[4/3]" imgClassName="transition-transform duration-700 group-hover:scale-[1.03]" />
            <span className="mt-3 block font-display text-[1.125rem] leading-snug text-g-ink group-hover:text-g-accent-deep">{p.name}</span>
            <span className="mt-1 block font-text text-[0.8125rem] text-g-ink-muted">
              {p.cards} cards · {p.best}
              {p.bestTier ? <TierTag tier={p.bestTier} /> : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
