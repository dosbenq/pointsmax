import Link from 'next/link'

export type MoneyPage = 'home' | 'portfolio' | 'spending' | 'worth' | 'calculators' | 'cards'

const PAGES: { id: MoneyPage; href: string; name: string }[] = [
  { id: 'home', href: '/money', name: 'This month' },
  { id: 'portfolio', href: '/money/portfolio', name: 'Portfolio' },
  { id: 'spending', href: '/money/spending', name: 'Spending' },
  { id: 'worth', href: '/money/worth', name: 'Net worth' },
  { id: 'calculators', href: '/money/calculators', name: 'Calculators' },
  { id: 'cards', href: '/money/cards', name: 'Cards' },
]

/** The way between the money pages. The example stays the example. */
export function MoneyNav({ page, example }: { page: MoneyPage; example: boolean }) {
  return (
    <nav className="mo-nav" aria-label="Your money">
      {PAGES.map((p) => <Link key={p.id} href={`${p.href}${example ? '?example=1' : ''}`} aria-current={p.id === page ? 'page' : undefined}>{p.name}</Link>)}
    </nav>
  )
}
