import '@fontsource-variable/bricolage-grotesque'
import './flow.css'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getLabPrograms } from '../_kit/programs'
import { SCENARIOS, type ScenarioId } from '../_kit/scenarios'
import { FlowApp } from './FlowApp'

export const metadata: Metadata = {
  title: 'B · Wallet flow (design preview)',
  robots: { index: false, follow: false },
}

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

// Direction B: your points as wallet cards that visibly flow into airline programs.
export default async function FlowPage({ searchParams }: PageProps) {
  const params = await searchParams
  const scenarioParam = typeof params.scenario === 'string' && params.scenario in SCENARIOS ? (params.scenario as ScenarioId) : null
  const hasLab = Boolean(scenarioParam) || typeof params.view === 'string'
  const scenario = hasLab ? SCENARIOS[scenarioParam ?? 'many'] : null
  const region = scenario?.region ?? (params.region === 'in' ? 'in' : 'us')

  return (
    <Suspense>
      <FlowApp
        key={`${scenario?.id ?? 'none'}-${hasLab}`}
        programs={{ us: getLabPrograms('us'), in: getLabPrograms('in') }}
        initialRegion={region}
        initial={scenario ? { wallet: scenario.wallet, trip: scenario.trip } : null}
        hasLab={hasLab}
      />
    </Suspense>
  )
}
