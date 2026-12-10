import { GUIDE_IMAGES } from '@/lib/guide/images'
import { Photo } from './Photo'
import { Eyebrow, Wrap } from './ui'

export const HOW_WE_CHECK = [
  {
    title: 'We read the bank’s own page',
    body: 'Blogs and forums are leads, not sources. A transfer appears here only once we find it in the bank’s own terms or on its card page.',
  },
  {
    title: 'We quote it and link it',
    body: 'Every transfer carries the sentence we relied on and a link to the page it came from, so you can check it yourself.',
  },
  {
    title: 'We date it',
    body: 'Banks change partners and ratios with little notice. Each fact shows the day we last read the page.',
  },
  {
    title: 'We say what we could not confirm',
    body: 'If the page confirms the ratio but not the cap, the transfer is marked partly confirmed. If we cannot confirm it at all, it is left out.',
  },
  {
    title: 'When the bank hides its table, we name who reported it',
    body: 'Some banks show their partner list only after you log in. There we rely on named tracker sites, mark the row Reported, and say who reported it and when. Where sources disagree, we say so and show no single rate.',
  },
] as const

/** The trust section: how a fact gets onto this site. */
export function HowWeCheck({ lastChecked }: { lastChecked: string | null }) {
  return (
    <section aria-labelledby="how-we-check" className="scroll-mt-6 bg-g-paper-deep" id="how-we-check-section">
      <Wrap className="grid gap-12 py-20 md:py-28 lg:grid-cols-[5fr_7fr] lg:gap-20">
        <div className="flex flex-col">
          <Eyebrow>How we check</Eyebrow>
          <h2 id="how-we-check" className="mt-4 scroll-mt-24 font-display text-g-h1 font-normal text-g-ink [font-variation-settings:'opsz'_120]">
            Facts you can check, <span className="italic text-g-accent">dated.</span>
          </h2>
          <p className="mt-5 max-w-md font-text text-g-lead text-g-ink-soft">
            Nothing here is sponsored and there are no affiliate links. Rankings follow the numbers on the bank&apos;s page.
          </p>
          {lastChecked ? (
            <p className="mt-6 font-text text-g-small text-g-ink-muted">Most recent check: {lastChecked}</p>
          ) : null}
          <Photo image={GUIDE_IMAGES['traveller-silhouette']} sizes="(min-width: 1024px) 36vw, 100vw" className="mt-10 hidden aspect-[4/5] lg:block" />
        </div>
        <ol className="self-center">
          {HOW_WE_CHECK.map((step, i) => (
            <li key={step.title} className="grid grid-cols-[3rem_1fr] gap-4 border-t border-g-rule-strong py-8 first:border-t-g-ink sm:grid-cols-[4.5rem_1fr]">
              <span className="font-display text-[2.25rem] leading-none text-g-accent tabular-nums">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3 className="font-display text-g-h3 font-normal text-g-ink">{step.title}</h3>
                <p className="mt-3 font-text text-g-body text-g-ink-soft">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Wrap>
    </section>
  )
}
