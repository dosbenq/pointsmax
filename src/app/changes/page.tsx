import Link from 'next/link'
import { ChangeExplorer } from '@/components/changes/ChangeExplorer'
import { Countdown, DateText, StatusChip } from '@/components/changes/DateAware'
import { ForYourCards } from '@/components/changes/ForYourCards'
import '@/components/changes/changes.css'
import { Spot } from '@/components/guide/art/spots/Spots'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { GUIDE_SOURCES } from '@/components/guides/content'
import { changesView, eventHeadline, eventLabel, type ChangeEvent } from '@/components/guides/changes'
import { CardObject } from '@/components/ui/CardObject'
import { Container, Surface } from '@/components/ui/Surface'
import { bankAccent } from '@/lib/guide/accents'
import { formatDate, formatNumber, numberWord, todayISO } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'Announced changes: what is changing, and when | PointsMax',
    description: 'Every transfer rate, cap, fee and pooling change Indian banks have announced, with what each does to your points before and after the date.',
    path: '/changes',
    sample: false,
  })
}

const KIND_LABEL = { transfer: 'Transfer rates', fee: 'Annual fee', pooling: 'Combining points' } as const

function Headline({ e, buildDate }: { e: ChangeEvent; buildDate: string }) {
  return <DateText effective={e.effective} buildDate={buildDate} ahead={eventHeadline(data, e, '0000-01-01')} past={eventHeadline(data, e, '9999-12-31')} />
}

/** The guide that works through this card's change, when there is one. */
function guideFor(card: string) {
  return GUIDE_SOURCES.find((g) => g.kind === 'change' && g.change?.card === card)
}

/**
 * What is changing: generated from the data's notices and dated rates, so a
 * new announcement needs no new code. The countdown, the status chips and the
 * "change on" / "changed on" wording follow the reader's date after
 * hydration (the build date before), so the page stays true after a date passes.
 */
export default function ChangesPage() {
  const buildDate = todayISO()
  const view = changesView(data, buildDate)
  const transfers = view.events.filter((e) => e.kind === 'transfer' && e.transfer)
  const others = view.events.filter((e) => e.kind !== 'transfer')
  const cards = new Set(view.events.flatMap((e) => e.cards))
  const nextEvents = view.next ? view.events.filter((e) => e.effective === view.next) : []
  const nextLabel = nextEvents.length ? [...new Set(nextEvents.map((e) => e.cards.map((c) => data.card(c)?.name ?? c).join(', ')))].join(' and ') : ''

  return (
    <GuideShell sample={false} current="/changes" surface="night">
      <Surface tone="night" pad="tight" className="overflow-hidden">
        <Container className="grid gap-12 pb-6 pt-6 md:grid-cols-[1.3fr_1fr] md:gap-16 md:pt-10">
          <div>
            <p className="pm-label text-accent">Changes</p>
            <h1 className="mt-5 max-w-[40rem] font-display text-g-h1 font-light text-fg [font-variation-settings:'opsz'_144]">What is changing, and what it does to your points.</h1>
            <p className="mt-6 max-w-[36rem] text-g-lead text-fg-soft">
              {view.events.length
                ? <>{numberWord(view.events.length).replace(/^./, (c) => c.toUpperCase())} announced {view.events.length === 1 ? 'change' : 'changes'} across {numberWord(cards.size)} {cards.size === 1 ? 'card' : 'cards'}, each worked out before and after its date. Rates checked {formatDate(RATES_CHECKED)}.</>
                : <>No bank we track has announced a change. Rates checked {formatDate(RATES_CHECKED)}.</>}
            </p>
            {transfers.length ? (
              <div className="mt-8 max-w-[38rem]">
                <ForYourCards buildDate={buildDate} events={view.events.map((e) => ({ id: e.id, effective: e.effective, cards: e.cards, label: KIND_LABEL[e.kind] }))} />
              </div>
            ) : null}
          </div>
          <div className="md:pt-2">
            {view.next ? (
              <Countdown effective={view.next} buildDate={buildDate} label={nextLabel} />
            ) : (
              <div className="grid justify-items-start gap-4">
                <Spot name="nothing-changing" size={160} tone="night" />
                <p className="max-w-[20rem] text-fg-soft">When a bank announces a change, it appears here with its date and what it does.</p>
              </div>
            )}
            {view.dates.length ? (
              <ol className="pm-timeline" aria-label="Dates">
                {view.dates.map((d) => (
                  <li key={d.date} className="pm-timeline__stop" data-status={d.status}>
                    <span aria-hidden className="pm-timeline__dot" />
                    <div>
                      <p className="flex flex-wrap items-center gap-3">
                        <span className="pm-timeline__date">{formatDate(d.date)}</span>
                        <StatusChip effective={d.date} buildDate={buildDate} className="pm-chip-status" />
                      </p>
                      <ul className="pm-timeline__items">
                        {d.events.map((e) => <li key={e.id}><a href={`#${e.id}`}>{eventLabel(data, e)}</a></li>)}
                      </ul>
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        </Container>
      </Surface>

      {transfers.map((e, i) => {
        const card = data.card(e.cards[0])!
        const guide = guideFor(card.slug)
        return (
          <Surface key={e.id} tone={i % 2 ? 'paper-deep' : 'paper'} pad="section" id={e.id} aria-labelledby={`${e.id}-h`} className="scroll-mt-16">
            <Container>
              <header className="pm-change-head">
                <div className="pm-change-head__stage">
                  <Link href={`/cards/${card.slug}`} className="pm-co-host block" aria-label={`${card.name} card page`}>
                    <CardObject card={card} size="fill" />
                  </Link>
                </div>
                <div>
                  <p className="flex flex-wrap items-center gap-3">
                    <span className="pm-label">{KIND_LABEL[e.kind]}</span>
                    <StatusChip effective={e.effective} buildDate={buildDate} className="pm-chip-status" />
                  </p>
                  <h2 id={`${e.id}-h`} className="mt-3 max-w-[40rem] font-display text-g-h2 text-fg"><Headline e={e} buildDate={buildDate} /></h2>
                  {e.text ? <p className="mt-3 max-w-[40rem] text-g-body text-fg-soft">{e.text}</p> : null}
                  <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-[0.9375rem] font-semibold">
                    {guide ? <Link href={`/guides/${guide.slug}`} className="inline-flex min-h-11 items-center underline decoration-accent underline-offset-4">Read the guide to this change</Link> : null}
                    <Link href={`/cards/${card.slug}`} className="inline-flex min-h-11 items-center underline decoration-rule-strong underline-offset-4">Every {card.name} route</Link>
                  </p>
                </div>
              </header>
              <div className="mt-10">
                <ChangeExplorer card={card.slug} effective={e.effective} buildDate={buildDate} accent={bankAccent(card.bank)} />
              </div>
            </Container>
          </Surface>
        )
      })}

      {others.length ? (
        <Surface tone="paper" pad="section" aria-labelledby="other-h">
          <Container>
            <h2 id="other-h" className="font-display text-g-h2 text-fg">Fees and combining points</h2>
            <p className="mt-3 max-w-[38rem] text-g-body text-fg-soft">Changes that do not touch the transfer rates, in the bank&apos;s own terms.</p>
            <ul className="pm-notice-list mt-8">
              {others.map((e) => {
                const card = data.card(e.cards[0])!
                return (
                  <li key={e.id} id={e.id} className="pm-notice scroll-mt-24">
                    <Link href={`/cards/${card.slug}`} className="pm-co-host block" aria-label={card.name}><CardObject card={card} size="sm" tilt={false} /></Link>
                    <div>
                      <p className="pm-notice__meta"><span className="pm-notice__kind">{KIND_LABEL[e.kind]}</span><StatusChip effective={e.effective} buildDate={buildDate} className="pm-chip-status" /></p>
                      <h3 className="pm-notice__title"><Headline e={e} buildDate={buildDate} /></h3>
                      <p className="pm-notice__text">{e.text}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
            <p className="mt-10 text-[0.875rem] text-fg-muted">
              {formatNumber(view.events.length)} announced {view.events.length === 1 ? 'change' : 'changes'}. Rates checked {formatDate(RATES_CHECKED)} · <Link href="/how-we-check" className="underline underline-offset-4">How we check</Link>
            </p>
          </Container>
        </Surface>
      ) : null}
    </GuideShell>
  )
}
