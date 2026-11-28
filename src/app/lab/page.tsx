import Link from 'next/link'

const DIRECTIONS = [
  { href: '/lab/board', name: 'A · Departure board', blurb: 'Airport signage: a sentence you fill in, results that flip into place on a split-flap board.' },
  { href: '/lab/flow', name: 'B · Wallet flow', blurb: 'Your cards as a wallet; points visibly flow into each airline program.' },
  { href: '/lab/pass', name: 'C · Boarding passes', blurb: 'One question at a time; each airline you can reach is a boarding pass you swipe through.' },
]

export default function LabIndex() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 font-sans">
      <h1 className="text-2xl font-semibold">PointsMax design directions</h1>
      <p className="mt-2 text-sm text-neutral-600">Unlinked previews. Use “Preview states” (bottom left) to see every state.</p>
      <ul className="mt-8 space-y-4">
        {DIRECTIONS.map((d) => (
          <li key={d.href}>
            <Link href={d.href} className="block rounded-xl border border-neutral-200 p-5 hover:border-neutral-400">
              <span className="font-medium">{d.name}</span>
              <span className="mt-1 block text-sm text-neutral-600">{d.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
