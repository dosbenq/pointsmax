'use client'

import { useMemo, useState } from 'react'
import { showToast } from '@/components/ui/Toast'
import { canConnect } from '@/lib/money/gmail'
import { buildMoney, isPartMonth, monthToShow, suggestLimit, type Row } from '@/lib/money/model'
import type { MoneyState } from '@/lib/money/money-state'
import { categoryOf, type CategoryId } from '@/lib/money/payees'
import { Accounts } from './Accounts'
import { HideAmounts } from './amount'
import { LimitCalendar } from './LimitCalendar'
import { MonthHead } from './MonthHead'
import { Payments } from './Payments'
import { EveryMonth, WhereItWent } from './Spending'
import { ChoosePdfs } from './Start'
import { GoodToKnow, Investments, Trips } from './Wealth'

export interface DashboardProps {
  state: MoneyState
  /** Changes the state shown: the visitor's own, or the example's for this visit. */
  onChange(next: (s: MoneyState) => MoneyState): void
  example: boolean
  onConnect(): void
  onChoose(files: FileList): void
  onClear(): void
}

/** The page once there is something to show. */
export function Dashboard({ state, onChange, example, onConnect, onChoose, onClear }: DashboardProps) {
  const money = useMemo(() => buildMoney(state), [state])
  const [chosen, setChosen] = useState<string | null>(null)
  const [hidden, setHidden] = useState(false)
  const limit = state.limit ?? suggestLimit(money)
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

  return (
    <HideAmounts value={hidden}>
      {month ? (
        <>
          <MonthHead months={money.months} chosen={month.month} partial={isPartMonth(money, month.month)} onChoose={setChosen} actions={actions} />
          <LimitCalendar money={money} limit={limit} onLimit={(next) => onChange((s) => ({ ...s, limit: next }))} />
          <div className="mo-section mo-pair">
            <WhereItWent key={month.month} month={month} />
            <EveryMonth repeats={money.repeats} />
          </div>
          <Trips trips={money.trips} example={example} />
        </>
      ) : (
        <div className="mo-head mo-head__top">
          <h1 className="pm-display">Your investments are in.</h1>
          <div className="mo-head__actions">{actions}</div>
        </div>
      )}
      <div className="mo-section mo-pair mo-pair--even">
        <Investments holdings={money.holdings} />
        <GoodToKnow facts={money.facts} />
      </div>
      {month ? <Payments money={money} month={month.month} onCategory={setCategory} /> : null}
      <Accounts state={state} money={money} onChoose={onChoose} onClear={onClear} example={example} />
    </HideAmounts>
  )
}
