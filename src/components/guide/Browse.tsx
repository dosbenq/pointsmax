import Link from 'next/link'
import { bestTransfer, ratioLabel, transfersForCard, transfersForProgram } from '@/lib/guide/model'
import { programImage } from '@/lib/guide/images'
import type { GuideModel, Program } from '@/lib/guide/types'
import { CardArt } from './CardArt'
import { Photo } from './Photo'
import { Eyebrow } from './ui'

/** Cards grouped by bank, each row linking to the card page. */
export function CardsByBank({ model }: { model: GuideModel }) {
  return (
    <div className="grid gap-x-12 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
      {model.banks.map((bank) => (
        <section key={bank.slug} aria-label={bank.name}>
          <Eyebrow className="border-b border-g-ink pb-3">{bank.name}</Eyebrow>
          <ul>
            {model.cards.filter((c) => c.bankSlug === bank.slug).map((card) => {
              const transfers = transfersForCard(model, card.slug)
              const programmes = new Set(transfers.map((t) => t.programSlug)).size
              const best = bestTransfer(transfers)
              return (
                <li key={card.slug} className="border-b border-g-rule">
                  <Link href={`/cards/${card.slug}`} className="group flex min-h-[5.25rem] items-center gap-4 py-4">
                    <CardArt card={card} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-[1.1875rem] leading-snug text-g-ink group-hover:text-g-accent-deep">{card.name}</span>
                      <span className="mt-1 block font-text text-[0.8125rem] text-g-ink-muted">
                        {programmes} {programmes === 1 ? 'programme' : 'programmes'}
                        {best ? <> · best rate {ratioLabel(best)}</> : null}
                      </span>
                    </span>
                    <span aria-hidden className="font-text text-g-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-g-accent">→</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

function ProgramRow({ model, program }: { model: GuideModel; program: Program }) {
  const transfers = transfersForProgram(model, program.slug)
  const cards = new Set(transfers.map((t) => t.cardSlug)).size
  const best = bestTransfer(transfers)
  return (
    <li className="border-b border-g-rule">
      <Link href={`/programs/${program.slug}`} className="group grid grid-cols-[5.5rem_1fr_auto] items-center gap-5 py-4">
        <Photo image={programImage(program)} sizes="88px" className="aspect-[4/3]" />
        <span className="min-w-0">
          <span className="block font-display text-[1.25rem] leading-snug text-g-ink group-hover:text-g-accent-deep">{program.name}</span>
          <span className="mt-1 block font-text text-[0.8125rem] text-g-ink-muted">
            {cards} {cards === 1 ? 'card' : 'cards'} transfer here{best ? <> · best rate {ratioLabel(best)}</> : null}
          </span>
        </span>
        <span aria-hidden className="font-text text-g-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-g-accent">→</span>
      </Link>
    </li>
  )
}

/** Airline and hotel programmes side by side. */
export function ProgramsByKind({ model }: { model: GuideModel }) {
  const groups = [
    { kind: 'airline' as const, title: 'Airlines' },
    { kind: 'hotel' as const, title: 'Hotels' },
  ]
  return (
    <div className="grid gap-12 md:grid-cols-2 md:gap-16">
      {groups.map((g) => {
        const programs = model.programs.filter((p) => p.kind === g.kind)
        if (programs.length === 0) return null
        return (
          <section key={g.kind} aria-label={g.title}>
            <Eyebrow className="border-b border-g-ink pb-3">{g.title}</Eyebrow>
            <ul>
              {programs.map((p) => <ProgramRow key={p.slug} model={model} program={p} />)}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
