import { Suspense } from 'react'
import NavBar from '@/components/NavBar'
import Footer from '@/components/Footer'
import { getCatalogPrograms, getCatalogTransferPartners } from '@/lib/catalog'
import { hasActiveIndiaTransfers } from '@/lib/india-search'
import { SearchScreen, type WalletProgram } from './search-screen'

type PageProps = {
  params: Promise<{ region: string }>
}

// The region home is the product: your points, your trip, what you can book.
export default async function RegionHome({ params }: PageProps) {
  const { region: rawRegion } = await params
  const region = rawRegion === 'in' ? 'in' : 'us'

  const programs: WalletProgram[] = getCatalogPrograms({ geography: region.toUpperCase() as 'US' | 'IN' })
    .filter((program) => program.type === 'transferable_points' || program.type === 'airline_miles')
    .map((program) => ({
      id: program.id,
      name: program.name,
      kind: program.type === 'transferable_points' ? ('bank' as const) : ('airline' as const),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

  const searchUnavailable =
    region === 'in' &&
    !hasActiveIndiaTransfers(getCatalogPrograms({ includeInactive: true }), getCatalogTransferPartners())

  return (
    <div className="flex min-h-screen flex-col bg-pm-bg">
      <NavBar />
      <main className="flex-1 pt-[var(--navbar-height)]">
        {searchUnavailable ? (
          <div className="mx-auto w-full max-w-3xl px-4 pb-24 pt-6 sm:px-6 sm:pt-12">
            <h1 className="text-2xl font-semibold tracking-tight text-pm-ink-900 sm:text-4xl">What can your points book?</h1>
            <div className="pm-card mt-5 space-y-3 p-4 sm:p-6">
              <p className="text-base font-medium text-pm-ink-900">
                We&apos;re re-checking every transfer rate against each bank&apos;s own published terms.
              </p>
              <p className="text-sm text-pm-ink-500">
                The search comes back once each one is confirmed. Until then we&apos;d rather show nothing than something wrong.
              </p>
            </div>
          </div>
        ) : (
          <Suspense>
            <SearchScreen region={region} programs={programs} />
          </Suspense>
        )}
      </main>
      <Footer />
    </div>
  )
}
