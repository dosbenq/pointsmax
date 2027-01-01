'use client'

import { useState } from 'react'
import type { MailboxId } from '@/lib/money/mailboxes'
import type { MonthPlan } from '@/lib/money/month-plan'
import { ConnectMailbox, problemText } from './ConnectMailbox'
import { PlanForm } from './PlanForm'
import { useRegion } from './region'
import type { Problem } from './use-reading'

/** What a visitor with nothing here sees: what the page does, and the way in. */
export function Start({ problem, onConnect, onChoose, onExample, onPlan }: { /** Starting without a statement. */ onPlan(plan: MonthPlan): void; problem: Problem | null; onConnect(mail: MailboxId): void; onChoose(files: FileList): void; onExample(): void }) {
  const us = useRegion().id === 'us'
  const [planning, setPlanning] = useState(false)
  return (
    <div className="mo-start">
      {problem ? (
        <div className="pm-notice pm-notice--warn mo-problem" role="alert">
          <p>{problemText(problem, false)}</p>
        </div>
      ) : null}
      <div className="mo-hero mo-hero-block" data-alone>
        <div>
          <h1 className="pm-display">Know what you can spend.</h1>
          <p className="pm-lead mo-hero__lead">Your month, your investments and your trips on one page.</p>
        </div>
        <div className="pm-panel mo-way">
          {planning ? (
            <>
              <h2 className="pm-h3">Four rough numbers</h2>
              <PlanForm plan={null} onSave={onPlan} onCancel={() => setPlanning(false)} save="See my month" />
            </>
          ) : (
            <>
              <button type="button" className="pm-btn" onClick={() => setPlanning(true)}>Start with four numbers</button>
              <p className="mo-way__or"><span>{us ? 'or bring in your accounts' : 'or bring in your statements'}</span></p>
              <ConnectMailbox onConnect={onConnect} onChoose={onChoose} quiet files={us ? 'Choose files' : undefined} />
              <button type="button" className="pm-textbtn mo-way__example" onClick={onExample}>See an example first</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
