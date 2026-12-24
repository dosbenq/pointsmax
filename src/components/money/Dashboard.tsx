'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { showToast } from '@/components/ui/Toast'
import { canConnect } from '@/lib/money/gmail'
import { netWorth } from '@/lib/money/own'
import { buildPortfolio } from '@/lib/money/portfolio'
import { buildMoney, isPartMonth, monthToShow, suggestLimit, type Row } from '@/lib/money/model'
import type { MoneyState } from '@/lib/money/money-state'
import { categoryOf, type CategoryId } from '@/lib/money/payees'
import { Accounts } from './Accounts'
import { Amount, HideAmounts } from './amount'
import { LimitCalendar } from './LimitCalendar'
import { MonthHead } from './MonthHead'
import { Payments } from './Payments'
import { EveryMonth, WhereItWent } from './Spending'
import { ChoosePdfs } from './Start'
import type { MoneyPage } from './MoneyNav'
import { BiggerPicture, ComingUp, MonthsInvested } from './Savings'
import { GoodToKnow, Trips } from './Wealth'
import { WorthPage } from './Worth'

export interface DashboardProps {
  page: Exclude<MoneyPage, 'portfolio'>
  /** ISO day. */
  today: string
  state: MoneyState
  /** Changes the state shown: the visitor's own, or the example's for this visit. */
  onChange(next: (s: MoneyState) => MoneyState): void
  example: boolean
  onConnect(): void
  onChoose(files: FileList): void
  onClear(): void
}

/** The pages about the bank, once there is something to show. */
export function Dashboard({ page, today, state, onChange, example, onConnect, onChoose, onClear }: DashboardProps) {
  const money = useMemo(() => buildMoney(state), [state])
  const portfolio = useMemo(() => buildPortfolio(state), [state])
  const [chosen, setChosen] = useState<string | null>(null)
  const [hidden, setHidden] = useState(false)
  const month = money.months.find((m) => m.month === chosen) ?? monthToShow(money)

  const setCategory = (row: Row, id: CategoryId) => {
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
      <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" aria-pressed={hidden} onClick={() => setHidden((h) => !h)}>Hide amounts</button>
      {example ? null : canConnect() ? (
        <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={onConnect}>Check for new statements</button>
      ) : (
        <ChoosePdfs onChoose={onChoose} className="pm-btn pm-btn--quiet pm-btn--sm">Add statement PDFs</ChoosePdfs>
      )}
    </>
  )

  const salary = month ? money.rows.find((r) => r.category === 'salary' && r.date.startsWith(month.month)) : undefined
  const head = month ? <MonthHead months={money.months} chosen={month.month} partial={isPartMonth(money, month.month)} onChoose={setChosen} actions={actions} about={page === 'spending' ? 'spent' : 'kept'} salary={salary !== undefined} /> : null
  const query = example ? '?example=1' : ''

  if (page === 'worth') return <HideAmounts value={hidden}><WorthPage state={state} money={money} portfolio={portfolio} today={today} onChange={onChange} actions={actions} /></HideAmounts>

  if (page === 'spending') {
    return (
      <HideAmounts value={hidden}>
        {month ? (
          <>
            {head}
            <div className="mo-section mo-pair">
              <WhereItWent key={month.month} month={month} />
              <EveryMonth repeats={money.repeats} />
            </div>
            <Trips trips={money.trips} example={example} />
            <Payments money={money} month={month.month} onCategory={setCategory} />
            <div className="mo-section mo-pair mo-pair--even"><GoodToKnow facts={money.facts} /></div>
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

  return (
    <HideAmounts value={hidden}>
      {head ?? (
        <div className="mo-head mo-head__top">
          <h1 className="pm-display">{portfolio ? 'Your investments are in.' : 'Your money page is started.'}</h1>
          <div className="mo-head__actions">{actions}</div>
        </div>
      )}
      {salary && !state.categories[salary.payee.key] ? (
        <div className="pm-notice mo-salary">
          <p>We took <strong><Amount paise={salary.amount} /></strong> from {salary.payee.name} as your salary.</p>
          <span className="mo-salary__acts">
            <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => onChange((s) => ({ ...s, categories: { ...s.categories, [salary.payee.key]: 'salary' } }))}>That is right</button>
            <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setCategory(salary, 'income')}>It is not</button>
          </span>
        </div>
      ) : null}
      <BiggerPicture portfolio={portfolio} worth={netWorth(money, portfolio, state.own)?.total ?? null} example={example} />
      <div className="mo-section mo-pair">
        <MonthsInvested portfolio={portfolio} money={money} />
        <ComingUp money={money} own={state.own} today={today} state={state} />
      </div>
      {month ? <p className="mo-section mo-note">Where it went, what repeats and every payment are on <Link className="pm-link" href={`/money/spending${query}`}>your spending page</Link>.</p> : null}
      <Accounts state={state} money={money} onChoose={onChoose} onClear={onClear} onRestore={(kept) => onChange(() => kept)} example={example} />
    </HideAmounts>
  )
}
