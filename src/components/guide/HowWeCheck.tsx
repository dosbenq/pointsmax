import { GUIDE_IMAGES } from '@/lib/guide/images'
import { Photo } from './Photo'
import { Eyebrow, Tag, Wrap } from './ui'

/** The four evidence tiers, worded the way every page labels them. */
export const HOW_WE_CHECK = [
  {
    title: 'Confirmed on the bank’s own site',
    tag: null,
    body: 'Where a bank publishes its partner table, terms or form, we read it there, quote the exact words, link the page and date our check. These rows carry no label: they are the plain facts.',
  },
  {
    title: 'Partly confirmed',
    tag: 'partial',
    body: 'The bank’s own site names the partner and a rate, but something is unsettled: the table does not say which way a ratio runs, the terms come from an expired offer, or two bank pages disagree. The row says which.',
  },
  {
    title: 'Reported by trackers',
    tag: 'reported',
    body: 'Some banks show their partner list only after you log in (HDFC’s SmartBuy) or publish nothing we can read (American Express India, ICICI). There we rely on named tracker sites, say who reported the rate and when, and rank these rows after every bank-confirmed one.',
  },
  {
    title: 'Sources disagree',
    tag: 'disputed',
    body: 'When our sources give different terms, or the bank prints a rate we cannot read, we show that the route exists but give no headline rate and no worked example.',
  },
  {
    title: 'What we leave out',
    tag: null,
    body: 'Anything we could not trace to a bank page or a named, dated source. Nothing here is sponsored, there are no affiliate links, and we do not say what miles are worth: only what your points become.',
  },
] as const

const TAG_LABEL = { partial: 'Partly confirmed', reported: 'Reported', disputed: 'Sources disagree' } as const

/** The trust section: how a fact gets onto this site. */
export function HowWeCheck({ lastChecked }: { lastChecked: string | null }) {
  return (
    <section aria-labelledby="how-we-check" className="scroll-mt-6 bg-g-paper-deep" id="how-we-check-section">
      <Wrap className="grid gap-12 py-20 md:py-28 lg:grid-cols-[5fr_7fr] lg:gap-20">
        <div className="flex flex-col">
          <Eyebrow>How we check</Eyebrow>
          <h2 id="how-we-check" className="mt-4 scroll-mt-24 font-display text-g-h1 font-normal text-g-ink [font-variation-settings:'opsz'_120]">
            Every rate says <span className="italic text-g-accent">where it came from.</span>
          </h2>
          <p className="mt-5 max-w-md font-text text-g-lead text-g-ink-soft">
            Not every bank publishes its transfer table. So each rate on this site carries one of four labels, and rankings always put the bank&apos;s own word first.
          </p>
          {lastChecked ? (
            <p className="mt-6 font-text text-g-small text-g-ink-muted">Most recent check: {lastChecked}</p>
          ) : null}
          <Photo image={GUIDE_IMAGES['traveller-silhouette']} sizes="(min-width: 1024px) 36vw, 100vw" className="mt-10 hidden aspect-[4/5] lg:block" />
        </div>
        <ol className="self-center">
          {HOW_WE_CHECK.map((step, i) => (
            <li key={step.title} className="grid grid-cols-[3rem_1fr] gap-4 border-t border-g-rule-strong py-7 first:border-t-g-ink sm:grid-cols-[4.5rem_1fr]">
              <span className="font-display text-[2.25rem] leading-none text-g-accent tabular-nums">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3 className="font-display text-g-h3 font-normal text-g-ink">{step.title}</h3>
                <p className="mt-3 font-text text-g-body text-g-ink-soft">{step.body}</p>
                {step.tag ? (
                  <p className="mt-3 flex items-center gap-2 font-text text-[0.8125rem] text-g-ink-muted">
                    Labelled <Tag tone={step.tag}>{TAG_LABEL[step.tag]}</Tag>
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </Wrap>
    </section>
  )
}
