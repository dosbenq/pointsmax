'use client'

import { useCallback, useEffect, useState } from 'react'
import { showToast } from '@/components/ui/Toast'
import type { MailboxId } from '@/lib/money/mailboxes'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { todayHere } from '@/lib/money/dates'
import { buildMoney } from '@/lib/money/model'
import { isEmptyMoney, type MoneyState } from '@/lib/money/money-state'
import type { InsideData } from '@/lib/money/inside'
import { ConnectMailbox, problemText } from './ConnectMailbox'
import { Countries } from './Countries'
import { Dashboard } from './Dashboard'
import { MoneyNav, type MoneyPage } from './MoneyNav'
import { PortfolioPage } from './Portfolio'
import { Start } from './Start'
import { Finding, Unlock } from './Unlock'
import { TravelPage } from './travel/TravelPage'
import { useMoney, useRegion } from './region'
import { useReading } from './use-reading'

const EXAMPLE_PARAM = 'example'

/** The money pages: the way in, the opening of statements, or what they add up to. All share one store. */
export function MoneyApp({ page }: { page: MoneyPage }) {
  const region = useRegion().id
  const { state, store, hydrated } = useMoney()
  const reading = useReading(store, hydrated, region)
  const [today] = useState(() => todayHere())
  const search = useSearch()
  const wantsExample = new URLSearchParams(search).has(EXAMPLE_PARAM)
  const [example, setExample] = useState<{ state: MoneyState; index: Record<string, number>; inside: InsideData } | null>(null)

  useEffect(() => {
    if (!wantsExample || example) return
    let here = true
    const made = region === 'us'
      ? Promise.all([import('@/lib/money/us/example'), import('@/lib/money/example-holdings')]).then(([us, holdings]) => ({ state: us.usExampleMoney(today), index: holdings.exampleIndex(today), inside: us.usExampleInside(today) }))
      : Promise.all([import('@/lib/money/example'), import('@/lib/money/example-holdings')]).then(([money, holdings]) => ({ state: money.exampleMoney(today), index: holdings.exampleIndex(today), inside: holdings.exampleInside(today) }))
    void made.then((m) => { if (here) setExample(m) })
    return () => {
      here = false
    }
  }, [wantsExample, example, today, region])

  /** Files are being dragged over the page. */
  const [over, setOver] = useState(false)
  const top = () => window.scrollTo({ top: 0 })
  const leaveExample = useCallback(() => replaceSearch(''), [])
  const connect = (mail: MailboxId) => reading.connect(mail)
  const choose = (files: FileList) => {
    if (wantsExample) leaveExample()
    void reading.choose([...files])
    top()
  }

  const seeExample = () => { replaceSearch(`?${EXAMPLE_PARAM}=1`); top() }

  const { stage } = reading
  const view = stage.at === 'finding' ? 'finding' : stage.at === 'files' ? 'files' : wantsExample ? 'example' : isEmptyMoney(state) ? 'start' : 'own'
  const changeExample = (next: (s: MoneyState) => MoneyState) => setExample((e) => (e ? { ...e, state: next(e.state) } : e))
  const bring = <ConnectMailbox again onConnect={connect} onChoose={choose} files={region === 'us' ? 'Add files' : 'Add statement files'} />
  const problem = stage.at === 'idle' ? stage.problem : null

  return (
    // No analytics in here: payments are the visitor's own business.
    <div className="mo ph-no-capture" data-hydrated={hydrated ? '' : undefined} data-view={view} data-drop={over ? '' : undefined}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
      onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setOver(false); choose(e.dataTransfer.files) }}>
      {view === 'finding' ? <Finding /> : null}
      {view === 'files' ? <Unlock reading={reading} onDone={() => { reading.leave(); top() }} /> : null}
      {view === 'finding' || view === 'files' ? null : <MoneyNav page={page} example={view === 'example'} amounts={view !== 'start'} {...(view === 'example' ? { state: example?.state, onChange: changeExample } : {})} />}
      {view === 'start' && page !== 'portfolio' && page !== 'travel' ? <Start problem={problem} onConnect={connect} onChoose={choose} onExample={seeExample} onPlan={(plan) => { store.set((s) => ({ ...s, plan })); top(); showToast({ text: 'Your month is set. Add what you spend, and it counts down.' }) }} /> : null}
      {view === 'start' && page === 'portfolio' ? <PortfolioPage state={state} onChange={(next) => store.set(next)} index={null} inside={null} today={today} actions={<>{bring}<button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={seeExample}>See an example first</button></>} /> : null}
      {/* Countries and trips can be added before any statement is. */}
      {view === 'start' && page === 'travel' ? <TravelPage state={state} money={buildMoney(state)} onChange={(next) => store.set(next)} today={today} example={false} actions={<>{bring}<button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={seeExample}>See an example first</button></>} /> : null}
      {view === 'example' ? (
        <>
          <div className="pm-notice mo-example">
            <p><strong>This is an example.</strong> Every name and amount is made up.</p>
            <button type="button" className="pm-btn pm-btn--sm" onClick={() => { leaveExample(); top() }}>{isEmptyMoney(state) ? 'Start with yours' : 'Back to yours'}</button>
          </div>
          {!example ? <p className="mo-wait" role="status">Putting the example together</p> : page === 'portfolio' ? <PortfolioPage state={example.state} onChange={changeExample} index={example.index} inside={example.inside} today={today} example actions={null} /> : <Dashboard page={page} today={today} example state={example.state} onChange={changeExample} onConnect={connect} onChoose={choose} onClear={leaveExample} />}
        </>
      ) : null}
      {view === 'own' ? (
        <>
          {problem ? <div className="pm-notice pm-notice--warn mo-example" role="alert"><p>{problemText(problem, true)}</p></div> : null}
          {page === 'portfolio' ? <PortfolioPage state={state} onChange={(next) => store.set(next)} index={null} inside={null} today={today} actions={bring} /> : <Dashboard
            page={page}
            today={today}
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
          />}
        </>
      ) : null}
      {view === 'finding' || view === 'files' ? null : <Countries path={page === 'home' ? '' : `/${page}`} />}
    </div>
  )
}
