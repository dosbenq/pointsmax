import { WalletButton } from '@/components/ui/WalletButton'
import { CardObject } from '@/components/ui/CardObject'
import { RankedPick } from '@/components/ui/editorial'
import { termsAt } from '@/lib/guide/calc'
import { allowanceText, formatNumber } from '@/lib/guide/calc/format'
import { bankAccent } from '@/lib/guide/accents'
import { data } from '@/lib/guide/client-data'
import { capProfile, type CapKind, type CapProfile } from './picks'
import { TransitionLink } from '@/components/ui/view-transitions'

const ORDER: { kind: CapKind; label: string }[] = [
  { kind: 'two-groups', label: 'Two shared allowances' },
  { kind: 'monthly', label: 'Resets every month' },
  { kind: 'single', label: 'One allowance for everything' },
  { kind: 'no-max', label: 'No maximum' },
  { kind: 'per-transfer', label: 'A limit per transfer' },
  { kind: 'programme-limit', label: 'The programme’s own limit' },
]

/** One sentence per kind of limit, from the card's own terms. */
export function capVerdict(p: CapProfile, kind: CapKind): string {
  const name = p.card.pointsName
  const own = p.allowances.filter((a) => a.allowance.counts === 'card_points').sort((a, b) => (a.allowance.group ?? 'Z').localeCompare(b.allowance.group ?? 'Z'))
  const first = own[0]
  if (kind === 'two-groups' && own.length > 1) {
    const [a, b] = own
    return `${allowanceText(a.allowance, name)} for ${formatNumber(a.programmes.length)} Group A partners and ${allowanceText(b.allowance, name)} for ${formatNumber(b.programmes.length)} in Group B. A transfer to one partner leaves less for every other partner in its group.`
  }
  if (kind === 'monthly' && first) {
    return `${allowanceText(first.allowance, name)}, shared by ${formatNumber(first.programmes.length)} partners${first.allowance.sharedWith && /booking/i.test(first.allowance.sharedWith) ? ' and by bookings made through the bank’s portal' : ''}. It starts again every month.`
  }
  if (kind === 'single' && first) return `${allowanceText(first.allowance, name)} for all ${formatNumber(first.programmes.length)} partners on the card together.`
  if (kind === 'no-max') {
    const route = data.routesForCard(p.card.slug).find((r) => termsAt(data, r, 'today').status === 'ok')
    const step = route?.min?.multipleOf
    return `The bank states no maximum on any of its ${formatNumber(p.routes)} partners${step && step > 1 ? `; points still move in steps of ${formatNumber(step)}` : ''}.`
  }
  if (kind === 'per-transfer') {
    const cap = data.routesForCard(p.card.slug).flatMap((r) => termsAt(data, r, 'today').caps ?? []).find((c) => c.period === 'transaction')
    return cap ? `At most ${formatNumber(cap.amount)} ${cap.unit === 'points' ? name : cap.unit} in one transfer to some partners. It does not limit the year; a larger amount goes in several transfers.` : 'A limit on each transfer, not on the year.'
  }
  const prog = p.allowances.find((a) => a.allowance.counts === 'programme_units')
  if (kind === 'programme-limit' && prog) {
    return `${data.programme(prog.programmes[0])?.name ?? 'The programme'} takes at most ${formatNumber(prog.allowance.amount)} ${prog.allowance.unit} a year from all the bank’s cards together, on top of the card’s own allowance.`
  }
  return ''
}

/** The kinds of limit, each shown on the card that shows it best (each card once). */
export function CapKindPicks({ cards }: { cards: string[] }) {
  const profiles = cards.map((c) => capProfile(data, c)).filter((p): p is CapProfile => Boolean(p))
  const used = new Set<string>()
  const picks = ORDER.flatMap(({ kind, label }) => {
    const p = profiles.filter((x) => x.kinds.includes(kind) && !used.has(x.card.slug)).sort((a, b) => b.routes - a.routes)[0]
    if (!p) return []
    used.add(p.card.slug)
    return [{ kind, label, p }]
  })
  return (
    <ol className="pm-g-picks">
      {picks.map(({ kind, label, p }, i) => {
        const main = p.allowances.find((a) => a.allowance.counts === 'card_points')
        return (
          <li key={kind}>
            <RankedPick
              rank={i + 1}
              job={label}
              accent={bankAccent(p.card.bank)}
              title={<TransitionLink href={`/cards/${p.card.slug}`} className="hover:underline">{p.card.name}</TransitionLink>}
              subtitle={`${formatNumber(p.routes)} partners with a number`}
              hero={
                <span className="pm-g-hero">
                  {kind === 'no-max' || !main ? <span>No maximum</span> : <><span className="pm-num">{formatNumber(main.allowance.amount)}</span><span className="pm-g-hero__unit">{p.card.pointsName} {main.allowance.period === 'month' ? 'a month' : 'a year'}</span></>}
                  {main?.fullMiles ? <span className="pm-g-hero__sub">A full allowance makes {formatNumber(main.fullMiles)} miles at the best airline rate on it</span> : null}
                </span>
              }
              verdict={capVerdict(p, kind)}
              specs={[
                ['Allowances', p.allowances.length ? p.allowances.map((a) => allowanceText(a.allowance, p.card.pointsName)).join('; ') : 'None'],
                ['No maximum stated', `${formatNumber(p.noMax)} of ${formatNumber(p.routes)} partners`],
                ['No cap stated', `${formatNumber(p.noneStated)} of ${formatNumber(p.routes)} partners`],
              ]}
              media={<CardObject card={p.card} size="sm" transitionName />}
              action={<WalletButton card={p.card.slug} name={p.card.name} openLink />}
            />
          </li>
        )
      })}
    </ol>
  )
}
