'use client'

import { useCallback, useEffect, useState } from 'react'
import { showToast } from '@/components/ui/Toast'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { isEmptyMoney, type MoneyState } from '@/lib/money/money-state'
import { useMoney } from '@/lib/money/money-store'
import { Dashboard } from './Dashboard'
import { Start } from './Start'
import { Finding, Unlock } from './Unlock'
import { useReading } from './use-reading'

const EXAMPLE_PARAM = 'example'

/** The money page: the way in, the opening of statements, or the year they add up to. */
export function MoneyApp() {
  const { state, store, hydrated } = useMoney()
  const reading = useReading(store, hydrated)
  const search = useSearch()
  const wantsExample = new URLSearchParams(search).has(EXAMPLE_PARAM)
  const [example, setExample] = useState<MoneyState | null>(null)

  useEffect(() => {
    if (!wantsExample || example) return
    let here = true
    void import('@/lib/money/example').then((m) => {
      if (here) setExample(m.exampleMoney(new Date().toISOString().slice(0, 10)))
    })
    return () => {
      here = false
    }
  }, [wantsExample, example])

  const top = () => window.scrollTo({ top: 0 })
  const leaveExample = useCallback(() => replaceSearch(''), [])
  const connect = () => reading.connect()
  const choose = (files: FileList) => {
    if (wantsExample) leaveExample()
    void reading.choose([...files])
    top()
  }

  const { stage } = reading
  const view = stage.at === 'finding' ? 'finding' : stage.at === 'files' ? 'files' : wantsExample ? 'example' : isEmptyMoney(state) ? 'start' : 'own'
  const problem = stage.at === 'idle' ? stage.problem : null

  return (
    // No analytics in here: payments are the visitor's own business.
    <div className="mo ph-no-capture" data-hydrated={hydrated ? '' : undefined} data-view={view}>
      {view === 'finding' ? <Finding /> : null}
      {view === 'files' ? <Unlock reading={reading} onDone={() => { reading.leave(); top() }} /> : null}
      {view === 'start' ? <Start problem={problem} onConnect={connect} onChoose={choose} onExample={() => { replaceSearch(`?${EXAMPLE_PARAM}=1`); top() }} /> : null}
      {view === 'example' ? (
        <>
          <div className="pm-notice mo-example">
            <p><strong>This is an example.</strong> Every name and amount is made up.</p>
            <button type="button" className="pm-btn pm-btn--sm" onClick={() => { leaveExample(); top() }}>{isEmptyMoney(state) ? 'Start with yours' : 'Back to yours'}</button>
          </div>
          {example ? <Dashboard example state={example} onChange={(next) => setExample((s) => (s ? next(s) : s))} onConnect={connect} onChoose={choose} onClear={leaveExample} /> : <p className="mo-wait" role="status">Putting the example together</p>}
        </>
      ) : null}
      {view === 'own' ? (
        <>
          {problem ? <div className="pm-notice pm-notice--warn mo-example" role="alert"><p>{problem === 'expired' ? 'Your Google sign-in ran out. Check again to sign in.' : problem === 'refused' ? 'Google was told no, so nothing new was read.' : 'Gmail could not be read just now. What you have is safe; try again in a minute.'}</p></div> : null}
          <Dashboard
            example={false}
            state={state}
            onChange={(next) => store.set(next)}
            onConnect={connect}
            onChoose={choose}
            onClear={() => {
              store.clear()
              top()
              showToast({ text: 'Everything is gone from this browser.' })
            }}
          />
        </>
      ) : null}
    </div>
  )
}
