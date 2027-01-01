'use client'

import Link from 'next/link'
import { MAILBOXES, readyMailboxes, type MailboxId } from '@/lib/money/mailboxes'
import { ChoosePdfs } from './ChoosePdfs'
import { useRegion } from './region'
import type { Problem } from './use-reading'

/** What went wrong with a mailbox, and what to do about it. `had`: the page already shows statements read before. */
export function problemText({ why, mail }: Problem, had: boolean): string {
  const { name, company } = MAILBOXES[mail]
  if (had) {
    if (why === 'expired') return `Your ${company} sign-in ran out. Check again to sign in.`
    if (why === 'refused') return `${company} was told no, so nothing new was read.`
    return `${name} could not be read just now. What you have is safe; try again in a minute.`
  }
  switch (why) {
    case 'refused': return `${company} was told no, so nothing was read. Connect again whenever you like, or choose the PDFs yourself.`
    case 'no-mail': return `${company} signed you in, but without the permission that lets this page read your email. Connect again and allow it, or choose the PDFs yourself.`
    case 'failed': return `Signing in to ${company} did not finish. Try once more.`
    case 'expired': return `Your ${company} sign-in lasts an hour, and it ran out. Connect again to carry on.`
    case 'denied': return mail === 'gmail'
      ? 'Google did not let this page read your email. Your account may need to be added as a tester, or your workplace may block it.'
      : 'Microsoft did not let this page read your email. It works with personal accounts, such as Outlook.com and Hotmail, that have a mailbox.'
    case 'busy': return `${name} is not answering right now. Try again in a minute.`
    case 'offline': return `There is no connection to ${name}. Check your internet and try again.`
    case 'none': return `No bank statements turned up in the last 13 months of this mailbox. Turn on email statements in your bank’s app, connect another ${company} account, or choose the PDFs yourself.`
  }
}

/**
 * The ways to bring statements in: a button for each mailbox this site is set
 * up for, and PDFs by hand. On the start screen it is the way in, with a note
 * for everyone else; `again` is the small one, for fetching what is new.
 */
export function ConnectMailbox({ onConnect, onChoose, again = false, quiet = false, files = 'Choose statement files' }: { onConnect(mail: MailboxId): void; onChoose(files: FileList): void; again?: boolean; /** Something else on the panel is the one jade action. */ quiet?: boolean; files?: string }) {
  const us = useRegion().id === 'us'
  // American banks do not email statements: their files come from the bank's own site.
  const boxes = us ? [] : readyMailboxes()
  if (again) {
    if (!boxes.length) return <ChoosePdfs onChoose={onChoose} className="pm-btn pm-btn--quiet pm-btn--sm">{files}</ChoosePdfs>
    return boxes.map((b) => (
      <button key={b.id} type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => onConnect(b.id)}>{boxes.length > 1 ? `Check ${b.name}` : 'Check for new statements'}</button>
    ))
  }
  return (
    <>
      {boxes.length ? (
        <div className="mo-mailboxes">
          {boxes.map((b) => <button key={b.id} type="button" className={quiet ? 'pm-btn pm-btn--quiet' : 'pm-btn'} onClick={() => onConnect(b.id)}>Connect {b.name}</button>)}
        </div>
      ) : null}
      <ChoosePdfs onChoose={onChoose} className={quiet || boxes.length ? 'pm-btn pm-btn--quiet' : 'pm-btn'}>{files}</ChoosePdfs>
      <p className="mo-way__note">
        {us ? 'CSV, QFX, QBO or OFX from your bank, card or broker. ' : boxes.length ? 'Read-only. ' : ''}Nothing leaves this browser. <Link className="pm-link" href="/privacy">Privacy</Link>
      </p>
    </>
  )
}
