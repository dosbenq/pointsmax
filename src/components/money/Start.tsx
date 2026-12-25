'use client'

import { useRef } from 'react'
import { canConnect } from '@/lib/money/gmail'
import { SOURCES } from '@/lib/money/sources'
import type { Problem } from './use-reading'

const PROBLEMS: Record<Problem, string> = {
  refused: 'Google was told no, so nothing was read. Connect again whenever you like, or choose the PDFs yourself.',
  'no-gmail': 'Google signed you in, but the box that lets this page read your email was not ticked. Connect again and tick it, or choose the PDFs yourself.',
  failed: 'Signing in to Google did not finish. Try once more.',
  expired: 'Your Google sign-in lasts an hour, and it ran out. Connect again to carry on.',
  denied: 'Google did not let this page read your email. Your account may need to be added as a tester, or your workplace may block it.',
  busy: 'Gmail is not answering right now. Try again in a minute.',
  offline: 'There is no connection to Gmail. Check your internet and try again.',
  none: 'No bank statements turned up in the last 13 months of this mailbox. Turn on email statements in your bank’s app, connect another Google account, or choose the PDFs yourself.',
}

/** Opens the file chooser: statement PDFs, and a broker's trade file. The field itself stays out of sight, so the button can look like every other button. */
export function ChoosePdfs({ onChoose, className, children }: { onChoose(files: FileList): void; className: string; children: React.ReactNode }) {
  const field = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className={className} onClick={() => field.current?.click()}>{children}</button>
      <input
        ref={field}
        type="file"
        accept="application/pdf,.pdf,.csv,text/csv"
        multiple
        hidden
        aria-label="Statement files"
        onChange={(e) => {
          if (e.target.files?.length) onChoose(e.target.files)
          e.target.value = ''
        }}
      />
    </>
  )
}

/** A made-up month, as four bands: the part, where it starts and how thick, where it lands and how thick. */
const PEEK: [string, number, number, number, number][] = [['planned', 9, 34, 0, 34], ['everyday', 43, 14, 42, 14], ['invested', 57, 20, 64, 20], ['left', 77, 24, 86, 24]]

const BANKS = SOURCES.filter((s) => s.kind === 'bank').map((s) => s.name)
const HOLDINGS = SOURCES.filter((s) => s.kind === 'holdings').length

/** What a visitor with nothing here sees: what the page does, and the way in. */
export function Start({ problem, onConnect, onChoose, onExample }: { problem: Problem | null; onConnect(): void; onChoose(files: FileList): void; onExample(): void }) {
  const gmail = canConnect()
  return (
    <div className="mo-start">
      {problem ? (
        <div className="pm-notice pm-notice--warn mo-problem" role="alert">
          <p>{PROBLEMS[problem]}</p>
        </div>
      ) : null}
      <div className="mo-hero mo-hero-block" data-alone>
        <div>
          <h1 className="pm-display">See where your money goes.</h1>
          <p className="pm-lead mo-hero__lead">Your bank already emails you everything. PointsMax finds those statements, opens them and turns them into one clear page: what came in, what went out, what you kept, and the trips in between.</p>
        </div>
        <div className="pm-panel mo-way">
          {gmail ? <button type="button" className="pm-btn" onClick={onConnect}>Connect Gmail</button> : null}
          <ChoosePdfs onChoose={onChoose} className={gmail ? 'pm-btn pm-btn--quiet' : 'pm-btn'}>Choose statement PDFs</ChoosePdfs>
          <p className="mo-way__note">{gmail ? 'Read-only, and only emails from your banks. ' : ''}Everything is read in this browser. Nothing is sent to us.</p>
          <button type="button" className="pm-textbtn mo-way__example" onClick={onExample}>See an example first</button>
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
            <h3 className="mo-step__title">We find your statements</h3>
            <p className="mo-step__line">The last 13 months, from {BANKS.length} Indian banks and {HOLDINGS} places that hold shares and funds. NSDL and CDSL go back five years.</p>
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
          <li><strong>It stays here.</strong> Your email, your statements and your passwords go from Google to this browser and no further. We have no server that could keep them.</li>
          <li><strong>We can only read.</strong> The page cannot send, delete or change an email. It looks for PDFs from the banks listed below and skips the rest.</li>
          <li><strong>What is saved is short.</strong> The payments, your balances and the last four digits of each account, in this browser only. Not the PDFs, not the passwords.</li>
          <li><strong>You can undo it.</strong> One button removes everything from this browser. Google lets you take the access back at any time, and it ends by itself after an hour.</li>
        </ul>
        <p className="mo-banks"><span className="pm-eyebrow">Banks it knows</span> {BANKS.join(', ')}. Another bank’s PDF may work too: choose it and see.</p>
      </section>
    </div>
  )
}
