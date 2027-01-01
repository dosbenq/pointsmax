'use client'

import { useState } from 'react'
import { GOOGLE_PERMISSIONS_URL } from '@/config/google'
import { monthName, monthShort } from '@/lib/money/dates'
import type { Money } from '@/lib/money/model'
import type { MoneyState } from '@/lib/money/money-state'
import { accountName, sourceOf } from '@/lib/money/sources'
import { Amount } from './amount'
import { Backup } from './Backup'
import { useRegion } from './region'
import { ChoosePdfs } from './ChoosePdfs'

const when = (d: string): string => `${monthShort(d.slice(0, 7))} ${d.slice(0, 4)}`

/** What the page was read from, what is missing, and the way to remove it all. */
export function Accounts({ state, money, onChoose, onClear, onRestore, example }: { state: MoneyState; money: Money; onChoose(files: FileList): void; onClear(): void; onRestore(kept: MoneyState): void; example: boolean }) {
  const us = useRegion().id === 'us'
  const [asking, setAsking] = useState(false)
  return (
    <section className="mo-section" aria-labelledby="mo-acc-h">
      <h2 id="mo-acc-h" className="pm-h2">What this is read from</h2>
      <div className="pm-panel">
        {money.accounts.length || state.holdings.length ? null : <p className="mo-none">No statements yet. Everything here is what you typed.</p>}
        <ul className="mo-rows">
          {money.accounts.map((a) => {
            const account = state.accounts.find((x) => x.id === a.id)!
            return (
              <li key={a.id}>
                <span className="mo-row__name">
                  {account.last4 && account.last4 !== '0000' ? accountName(account).replace(` ending ${account.last4}`, '') : accountName(account)}{account.last4 && account.last4 !== '0000' ? <span className="pm-muted"> ending {account.last4}</span> : null}
                  <span className="mo-row__meta">
                    {a.statements} {a.statements === 1 ? 'statement' : 'statements'}, {when(a.from) === when(a.to) ? when(a.from) : `${when(a.from)} to ${when(a.to)}`}
                    {a.gaps.length ? <span className="pm-tag pm-tag--warn">Missing {a.gaps.length > 2 ? `${a.gaps.length} months` : a.gaps.map(monthName).join(' and ')}</span> : null}
                    {a.adds ? <span className="pm-tag pm-tag--brand">Adds up</span> : <span className="pm-tag pm-tag--warn">Does not fully add up</span>}
                  </span>
                </span>
                {a.balance === null ? null : <span className="mo-row__fig"><Amount paise={a.balance} /></span>}
              </li>
            )
          })}
          {[...new Map(state.holdings.map((h) => [`${h.source}${h.place ?? ''}`, h])).values()].map((h) => (
            <li key={`${h.source}${h.place ?? ''}`}>
              <span className="mo-row__name">{sourceOf(h.source).name}{h.place ? <span className="pm-muted"> ending {h.place}</span> : null}<span className="mo-row__meta">{h.items.length} {us ? 'stocks' : 'shares'} and funds, latest from {when(h.asOf)}</span></span>
              <span className="mo-row__fig"><Amount paise={h.items.reduce((n, i) => n + i.value, 0)} /></span>
            </li>
          ))}
        </ul>
        {example ? null : (
          <div className="mo-acc__acts">
            <ChoosePdfs onChoose={onChoose} className="pm-btn pm-btn--quiet pm-btn--sm">{us ? 'Add files' : 'Add statement files'}</ChoosePdfs>
            {us ? null : <a className="pm-btn pm-btn--quiet pm-btn--sm" href={GOOGLE_PERMISSIONS_URL} target="_blank" rel="noreferrer">Take back Google access</a>}
            {asking ? (
              <span className="mo-acc__ask">
                <span>Remove every payment, plan and choice from this browser?</span>
                <button type="button" className="pm-btn pm-btn--sm mo-remove" onClick={onClear}>Remove it all</button>
                <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setAsking(false)}>Keep it</button>
              </span>
            ) : (
              <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setAsking(true)}>Remove everything</button>
            )}
          </div>
        )}
        {example ? null : <Backup state={state} onRestore={onRestore} />}
      </div>
    </section>
  )
}
