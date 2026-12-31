'use client'

import { useMemo, useState } from 'react'
import { showToast } from '@/components/ui/Toast'
import type { MailboxId } from '@/lib/money/mailboxes'
import { netWorth, usualMonth } from '@/lib/money/own'
import { buildPortfolio } from '@/lib/money/portfolio'
import { buildMoney, TYPED, isPartMonth, monthToShow, suggestLimit, type Row } from '@/lib/money/model'
import type { MoneyState } from '@/lib/money/money-state'
import { categoryOf, type CategoryId } from '@/lib/money/payees'
import { Accounts } from './Accounts'
import { comingUp } from '@/lib/money/savings'
import { HideAmounts } from './amount'
import { GoalsInShort, SetUp, WorthALook } from './Attention'
import { Doorways } from './Doorways'
import { LimitCalendar } from './LimitCalendar'
import { MonthHead } from './MonthHead'
import { Payments } from './Payments'
import { EveryMonth, SpentAtAGlance, WhereItWent } from './Spending'
import { ChoosePdfs } from './ChoosePdfs'
import { ConnectMailbox } from './ConnectMailbox'
import type { MoneyPage } from './MoneyNav'
import { AtAGlance, ComingUp, MonthsInvested } from './Savings'
import { Today } from './Today'
import { useHideAmounts } from './use-hidden'
import { TravelPage } from './travel/TravelPage'
import { TripsLine } from './travel/TripsLine'
import { GoodToKnow } from './Wealth'
import { WorthPage } from './Worth'

export interface DashboardProps {
  page: Exclude<MoneyPage, 'portfolio'>
  /** ISO day. */
  today: string
  state: MoneyState
  /** Changes the state shown: the visitor's own, or the example's for this visit. */
  onChange(next: (s: MoneyState) => MoneyState): void
  example: boolean
  onConnect(mail: MailboxId): void
  onChoose(files: FileList): void
  onClear(): void
}

/** The pages about the bank, once there is something to show. */
export function Dashboard({ page, today, state, onChange, example, onConnect, onChoose, onClear }: DashboardProps) {
  const money = useMemo(() => buildMoney(state), [state])
  const portfolio = useMemo(() => buildPortfolio(state), [state])
  const [chosen, setChosen] = useState<string | null>(null)
  const [hidden] = useHideAmounts()
  const month = money.months.find((m) => m.month === chosen) ?? monthToShow(money)

  const setCategory = (row: Row, id: CategoryId) => {
    if (row.account === TYPED) {
      const put = (category: CategoryId) => onChange((s) => ({ ...s, typed: s.typed.map((t) => (t.id === row.id ? { ...t, category } : t)) }))
      put(id)
      showToast({ text: `${row.payee.name} now counts as ${categoryOf(id).name}.`, action: { label: 'Undo', onClick: () => put(row.category) } })
      return
    }
    const before = state.categories[row.payee.key]
    onChange((s) => ({ ...s, categories: { ...s.categories, [row.payee.key]: id } }))
    showToast({
      text: `${row.payee.name} now counts as ${categoryOf(id).name}, everywhere.`,
      action: {
        label: 'Undo',
        onClick: () =>
          onChange((s) => {
            const categories = { ...s.categories }
            if (before) categories[row.payee.key] = before
            else delete categories[row.payee.key]
            return { ...s, categories }
          }),
      },
    })
  }

  const actions = (
    <>
      {example ? null : <ConnectMailbox again onConnect={onConnect} onChoose={onChoose} files="Add statement files" />}
    </>
  )

  const salary = month ? money.rows.find((r) => r.category === 'salary' && r.date.startsWith(month.month)) : undefined
  const head = (more?: React.ReactNode, own: React.ReactNode = actions) => month ? <MonthHead money={money} usual={usualMonth(money)} months={money.months} chosen={month.month} partial={isPartMonth(money, month.month)} onChoose={setChosen} actions={own} about={page === 'spending' ? 'spent' : 'kept'} quiet={page !== 'spending'} salary={salary !== undefined}>{more}</MonthHead> : null

  if (page === 'worth') return <HideAmounts value={hidden}><WorthPage example={example} state={state} money={money} portfolio={portfolio} today={today} onChange={onChange} actions={actions} /></HideAmounts>

  if (page === 'travel') return <HideAmounts value={hidden}><TravelPage example={example} state={state} money={money} today={today} onChange={onChange} actions={actions} /></HideAmounts>

  if (page === 'spending') {
    return (
      <HideAmounts value={hidden}>
        {month ? (
          <>
            {head(<SpentAtAGlance month={month} money={money} />)}
            <div className="mo-section mo-pair">
              <WhereItWent key={month.month} month={month} />
              <EveryMonth repeats={money.repeats} />
            </div>
            <Payments money={money} month={month.month} onCategory={setCategory} />
            <Doorways only="cards" month={month} example={example} />
            <div className="mo-section"><GoodToKnow facts={money.facts} /></div>
            <TripsLine trips={money.trips} example={example} />
            {state.limit === null ? (
              <section className="mo-section" aria-labelledby="mo-lim-h">
                <h2 id="mo-lim-h" className="pm-h2">A daily limit, if you want one</h2>
                <div className="pm-panel mo-ask">
                  <p>Pick an amount for everyday spending, and see each day of the year against it. It stays off until you choose.</p>
                  <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => onChange((s) => ({ ...s, limit: suggestLimit(money) }))}>Set a daily limit</button>
                </div>
              </section>
            ) : (
              <>
                <LimitCalendar money={money} limit={state.limit} onLimit={(next) => onChange((s) => ({ ...s, limit: next }))} />
                <p className="mo-add-row"><button type="button" className="pm-textbtn" onClick={() => onChange((s) => ({ ...s, limit: null }))}>Turn the daily limit off</button></p>
              </>
            )}
          </>
        ) : (
          <div className="mo-head">
            <h1 className="pm-display">Spending comes from your bank.</h1>
            <p className="pm-lead">Add a bank statement and this page shows where each month went, what repeats, and every payment.</p>
            <div className="mo-head__actions mo-head__actions--below">{actions}</div>
          </div>
        )}
      </HideAmounts>
    )
  }

  const pick = (row: Row, id: CategoryId) => setCategory(row, id)
  const glance = <AtAGlance portfolio={portfolio} worth={netWorth(money, portfolio, state.own)} next={comingUp(money.repeats, state.own, today).find((c) => c.kind === 'bill' || c.kind === 'invest')} example={example} />
  return (
    <HideAmounts value={hidden}>
      <Today state={state} money={money} today={today} onChange={onChange} actions={actions} glance={glance} example={example} />
      <div className="mo-section mo-pair">
        <WorthALook state={state} money={money} today={today} onPick={pick} onChange={onChange} bring={actions} example={example} />
        <ComingUp money={money} own={state.own} today={today} state={state} />
      </div>
      {example ? null : <SetUp state={state} onChange={onChange} bring={(label) => <ChoosePdfs onChoose={onChoose} className="pm-btn pm-btn--quiet pm-btn--sm">{label}</ChoosePdfs>} />}
      {month && state.statements.length ? head(null, null) : null}
      <div className="mo-section mo-pair">
        <MonthsInvested portfolio={portfolio} money={money} />
        <div>
          <GoalsInShort state={state} money={money} portfolio={portfolio} today={today} example={example} />
          <TripsLine trips={money.trips} example={example} />
        </div>
      </div>
      <Doorways month={month} invested={month && month.invested > 0 ? month.invested : undefined} example={example} />
      <Accounts state={state} money={money} onChoose={onChoose} onClear={onClear} onRestore={(kept) => onChange(() => kept)} example={example} />
    </HideAmounts>
  )
}
