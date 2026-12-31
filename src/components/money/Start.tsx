'use client'

import { useState } from 'react'
import { readyMailboxes, type MailboxId } from '@/lib/money/mailboxes'
import { SOURCES } from '@/lib/money/sources'
import type { MonthPlan } from '@/lib/money/month-plan'
import { ConnectMailbox, problemText } from './ConnectMailbox'
import { PlanForm } from './PlanForm'
import type { Problem } from './use-reading'

/** A made-up month, as four bands: the part, where it starts and how thick, where it lands and how thick. */
const PEEK: [string, number, number, number, number][] = [['planned', 9, 34, 0, 34], ['everyday', 43, 14, 42, 14], ['invested', 57, 20, 64, 20], ['left', 77, 24, 86, 24]]

const BANKS = SOURCES.filter((s) => s.kind === 'bank').map((s) => s.name)
const HOLDINGS = SOURCES.filter((s) => s.kind === 'holdings').length

/** What a visitor with nothing here sees: what the page does, and the way in. */
export function Start({ problem, onConnect, onChoose, onExample, onPlan }: { /** Starting without a statement. */ onPlan(plan: MonthPlan): void; problem: Problem | null; onConnect(mail: MailboxId): void; onChoose(files: FileList): void; onExample(): void }) {
  const [planning, setPlanning] = useState(false)
  const mail = readyMailboxes().length > 0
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
          <p className="pm-lead mo-hero__lead">Your month, your spending, your investments and your trips on one clear page. Bring in your bank statements, or start with four rough numbers.</p>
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
              <p className="mo-way__or"><span>or bring in your statements</span></p>
              <ConnectMailbox onConnect={onConnect} onChoose={onChoose} quiet />
              <button type="button" className="pm-textbtn mo-way__example" onClick={onExample}>See an example first</button>
            </>
          )}
        </div>
      </div>

      <section aria-labelledby="mo-how-h" className="mo-section">
        <h2 id="mo-how-h" className="pm-h2">How it works</h2>
        <ol className="mo-steps">
          <li className="mo-step">
            <span className="mo-step__pic" aria-hidden>
              <span className="mo-mails">
                <span><b>HDFC Bank</b><i>November statement</i></span>
                <span><b>Axis Bank</b><i>November statement</i></span>
                <span><b>NSDL</b><i>Your holdings</i></span>
              </span>
            </span>
            <span className="mo-step__n" aria-hidden>1</span>
            <h3 className="mo-step__title">{mail ? 'We find your statements' : 'Bring in your statements'}</h3>
            <p className="mo-step__line">{mail ? 'The last 13 months, from' : 'PDFs or spreadsheets, a year of them if you can. It knows'} {BANKS.length} Indian banks and {HOLDINGS} places that hold shares and funds. {mail ? 'NSDL and CDSL go back five years.' : 'Drop the files anywhere on this page.'}</p>
          </li>
          <li className="mo-step">
            <span className="mo-step__pic" aria-hidden>
              <span className="mo-rule"><span><b>ANAN</b><i>name</i></span><em>+</em><span><b>1409</b><i>birthday</i></span></span>
            </span>
            <span className="mo-step__n" aria-hidden>2</span>
            <h3 className="mo-step__title">You unlock them once</h3>
            <p className="mo-step__line">Each bank builds its password from things you know. Type those once and every file opens.</p>
          </li>
          <li className="mo-step">
            <span className="mo-step__pic" aria-hidden>
              <svg className="mo-peek" viewBox="0 0 220 110">
                {PEEK.map(([part, y, h, to, tall]) => <g key={part} fill={`rgb(var(--pm-m-${part}))`}><path d={`M8,${y}C110,${y} 110,${to} 212,${to}V${to + tall}C110,${to + tall} 110,${y + h} 8,${y + h}Z`} opacity="0.4" /><rect x="212" y={to} width="8" height={tall} rx="3" /></g>)}
                <rect width="8" height="92" y="9" rx="3" fill="rgb(var(--pm-hero))" />
              </svg>
            </span>
            <span className="mo-step__n" aria-hidden>3</span>
            <h3 className="mo-step__title">You see the whole picture</h3>
            <p className="mo-step__line">What you kept and invested each month, how your portfolio grew, what repeats, and where you travelled.</p>
          </li>
        </ol>
      </section>

      <section aria-labelledby="mo-safe-h" className="mo-section">
        <h2 id="mo-safe-h" className="pm-h2">What happens to your data</h2>
        <ul className="pm-panel mo-safe">
          <li><strong>It stays here.</strong> Your email, your statements and your passwords go from your mailbox to this browser and no further. We have no server that could keep them.</li>
          <li><strong>We can only read.</strong> The page cannot send, delete or change an email. It opens emails from the banks listed below and skips the rest.</li>
          <li><strong>What is saved is short.</strong> The payments, your balances and the last four digits of each account, in this browser only. Not the PDFs, not the passwords.</li>
          <li><strong>You can undo it.</strong> One button removes everything from this browser. Google and Microsoft let you take the access back at any time, and it ends by itself after an hour.</li>
        </ul>
        <p className="mo-banks"><span className="pm-eyebrow">Banks it knows</span> {BANKS.join(', ')}. Another bank’s PDF may work too: choose it and see.</p>
      </section>
    </div>
  )
}
