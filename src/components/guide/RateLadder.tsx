import { formatDate, formatNumber, periodWord, unitWord } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { rateLadder, unnumberedRoutes } from '@/lib/guide/views'
import type { ClientCard } from '@/lib/guide/calc'
import { StatusMark } from '../ui/StatusMark'
import { Surface } from '../ui/Surface'

function chipName(slug: string): string {
  const p = data.programme(slug)
  if (!p) return slug
  return p.kind === 'airline' ? p.operator : p.name
}

/**
 * What one lakh of a card's points becomes, grouped by result, best first,
 * on the Night surface: a card's whole partner list at a glance. Figures come
 * from the engine (within every cap); the example amount is labelled.
 */
export function RateLadder({ card }: { card: ClientCard }) {
  const steps = rateLadder(data, card.slug, EXAMPLE_POINTS)
  if (steps.length === 0) return null
  const left = unnumberedRoutes(data, card.slug)
  const change = steps.some((s) => s.result.route?.change)
  return (
    <Surface tone="night" pad="none" as="div" className="rounded-[var(--pm-r-lg)] px-5 py-9 sm:px-10 md:px-12 md:py-12">
      <p className="pm-label text-accent">At a glance, for an example balance</p>
      <h2 id="at-a-glance" className="mt-3 max-w-[40rem] font-display text-g-h2 font-light">
        {formatNumber(EXAMPLE_POINTS)} {card.pointsName} become
      </h2>
      <ol className="mt-7">
        {steps.map((step) => {
          const r = step.result
          const capped = r.limits.find((l) => l.kind === 'allowance')
          const a = capped && capped.kind === 'allowance' ? r.allowances.find((x) => x.allowance.id === capped.allowanceId)?.allowance : null
          return (
            <li key={`${step.kind}-${step.ratio.join(':')}-${step.tier}-${r.miles}-${a?.id ?? ''}`} className="grid gap-x-8 gap-y-2 border-t border-rule py-4 sm:grid-cols-[13rem_1fr] md:grid-cols-[15rem_1fr]">
              <div>
                <p className={step.tier === 'reported' ? 'text-fg-soft' : 'text-fg'}>
                  <span className="pm-num text-[1.875rem] font-light md:text-[2.25rem]">{formatNumber(r.miles)}</span>
                  <span className="ml-2 text-[0.8125rem] text-fg-soft">{step.kind === 'airline' ? unitWord('airline', r.miles) : `hotel ${unitWord('hotel', r.miles)}`}</span>
                </p>
                <p className="mt-1 flex items-center gap-2 text-[0.75rem] text-fg-muted">
                  at {formatNumber(step.ratio[0])} : {formatNumber(step.ratio[1])}
                  <StatusMark tier={step.tier} />
                </p>
                {a ? <p className="mt-1.5 text-[0.75rem] leading-snug text-fg-soft">Up to {formatNumber(r.pointsUsed)} {card.pointsName} {periodWord(a.period)} can move, not {formatNumber(EXAMPLE_POINTS)}.</p> : null}
              </div>
              <ul className="flex flex-wrap content-start gap-x-1 gap-y-1 self-center">
                {step.programmes.map((p, i) => (
                  <li key={p} className="text-[0.9375rem] text-fg-soft">
                    <a href={`#t-${p}`} className="inline-flex min-h-8 items-center underline decoration-fg/25 underline-offset-4 hover:text-fg hover:decoration-fg">{chipName(p)}</a>
                    {i < step.programmes.length - 1 ? <span aria-hidden className="text-fg-muted">,</span> : null}
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ol>
      <p className="mt-5 max-w-[48rem] text-[0.8125rem] leading-relaxed text-fg-muted">
        Rounded down to whole transfers, within each yearly or monthly cap; a shared cap is one allowance for every partner on it, so using it on one leaves less for the rest.
        {change ? <> Today&apos;s rates; the bank has announced changes from {formatDate(steps.find((s) => s.result.route?.change)?.result.route?.change?.effective ?? '')}, shown on each row below.</> : null}
        {left.length > 0 ? <> Not shown, because we could not confirm a rate: {left.map((r) => chipName(r.programme)).join(', ')}.</> : null}
      </p>
    </Surface>
  )
}
