'use client'

import { useState, type FormEvent } from 'react'
import { fieldLabel, ruleInWords, type Details, type FieldId, type FieldNeed } from '@/lib/money/passwords'
import { SOURCES, sourceOf, type SourceId } from '@/lib/money/sources'
import { monthOf, monthShort } from '@/lib/money/dates'
import { ChoosePdfs } from './ChoosePdfs'
import type { FileGroup, Reading } from './use-reading'

const count = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`

const listed = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0])

function span(g: FileGroup): string {
  const days = g.files.map((f) => f.date).filter((d): d is string => d !== null).sort()
  if (!days.length) return count(g.files.length, 'file')
  const text = (d: string) => `${monthShort(monthOf(d))} ${d.slice(0, 4)}`
  const [from, to] = [text(days[0]), text(days.at(-1)!)]
  return `${count(g.files.length, 'statement')}, ${from === to ? from : `${from} to ${to}`}`
}

function FieldFor({ need, value, onChange, first }: { need: FieldNeed; value: string; onChange(v: string): void; first: boolean }) {
  const id = `mo-f-${need.field.replace(':', '-')}`
  const kind = need.field.split(':')[0]
  const props = {
    name: { autoComplete: 'name', placeholder: 'As the bank has it', autoCapitalize: 'words' },
    dob: { type: 'date', autoComplete: 'bday', min: '1900-01-01' },
    mobile: { inputMode: 'numeric', autoComplete: 'on', placeholder: '12345', pattern: '[\\d\\s+-]{5,16}', title: 'At least the last five digits' },
    pan: { autoComplete: 'on', placeholder: 'ABCDE1234F', pattern: '\\s*[A-Za-z]{5}\\d{4}[A-Za-z]\\s*', title: 'Five letters, four digits and a letter', autoCapitalize: 'characters' },
    id: { autoComplete: 'on', autoCapitalize: 'none' },
    account: { inputMode: 'numeric', autoComplete: 'on' },
  }[kind] as React.InputHTMLAttributes<HTMLInputElement>
  return (
    <div className="mo-field">
      <label className="pm-fieldlabel" htmlFor={id}>{fieldLabel(need.field)}</label>
      <input id={id} name={`pm-${kind}${need.field.includes(':') ? `-${need.field.split(':')[1]}` : ''}`} className="pm-input" spellCheck={false} aria-describedby={`${id}-o`} autoFocus={first} {...props} value={value} onChange={(e) => onChange(e.target.value)} />
      <p id={`${id}-o`} className="mo-field__opens">For {listed(need.opens.map((s) => sourceOf(s).name))}</p>
    </div>
  )
}

function GroupRow({ g, tried, opening, typed, onType, onSource }: { g: FileGroup; tried: boolean; opening: boolean; typed: string; onType(v: string): void; onSource(s: SourceId): void }) {
  const n = (state: string) => g.files.filter((f) => f.state === state).length
  const [read, locked, broken, unclear, card] = [n('read'), n('locked'), n('broken'), n('unclear'), n('card')]
  const waiting = n('waiting')
  const total = g.files.length
  const status = opening && waiting ? 'Opening' : read === total ? 'Read' : read ? `${read} of ${total} read` : waiting ? 'Found' : locked ? 'Locked' : card ? 'Card statement' : broken ? 'Could not open' : 'Could not read'
  const stuck = tried && locked > 0
  const shut = g.files.filter((f) => f.state === 'locked')
  const hints = [...new Set(shut.map((f) => f.hint).filter((h): h is string => h !== null))]
  const missed = g.source ? [...new Set(shut.flatMap((f) => f.tried ?? []))].map((t) => ruleInWords(t, g.source!)) : []
  const untried = g.source !== null && !typed.trim() ? shut.filter((f) => !f.tried?.length).length : 0
  const id = `mo-p-${g.key.replace(/\W/g, '')}`
  return (
    <li className="mo-found__row">
      <div className="mo-found__head">
        <div className="mo-found__text">
          <span className="mo-found__name">{g.title}</span>
          <span className="mo-found__meta">{g.source ? span(g) : 'One file'}</span>
        </div>
        <span className={`pm-tag${status === 'Read' ? ' pm-tag--brand' : stuck || broken || unclear ? ' pm-tag--warn' : ''}`}>{status}</span>
      </div>
      {card ? <p className="mo-found__note">{card === total ? 'This is a credit card statement.' : `${count(card, 'credit card statement')} left out.`} Cards will get a page of their own.</p> : null}
      {unclear ? <p className="mo-found__note">{count(unclear, 'file')} opened, but the layout is one we have not learned yet, so nothing was taken from {unclear === 1 ? 'it' : 'them'}.</p> : null}
      {broken ? <p className="mo-found__note">{count(broken, 'file')} could not be opened as a PDF.</p> : null}
      {stuck ? (
        <div className="mo-found__fix">
          {g.source === null ? (
            <div className="mo-field">
              <label className="pm-fieldlabel" htmlFor={`${id}-s`}>Which bank is this from?</label>
              <select id={`${id}-s`} className="pm-input" value="" onChange={(e) => onSource(e.target.value as SourceId)}>
                <option value="" disabled>Choose</option>
                {SOURCES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          ) : null}
          {untried ? <p className="mo-found__note">{count(untried, 'file')} not tried yet: a detail {untried === 1 ? 'it needs' : 'they need'} is still empty.</p> : null}
          {missed.length ? <p className="mo-found__note">These did not open {shut.length === 1 ? 'it' : 'all of them'}: {missed.join('; or ')}.</p> : null}
          {hints.map((h) => <p key={h} className="mo-found__hint">The bank’s email says: “{h}”</p>)}
          <div className="mo-field">
            <label className="pm-fieldlabel" htmlFor={id}>{g.source ? 'Or type the password itself' : 'Or type its password'}</label>
            <input id={id} name={`pm-password-${g.key}`} className="pm-input" type="password" autoComplete="off" value={typed} onChange={(e) => onType(e.target.value)} />
          </div>
        </div>
      ) : null}
    </li>
  )
}

/** What was found, the few details that open it, and how the opening goes. */
export function Unlock({ reading, onDone }: { reading: Reading; onDone(): void }) {
  const { groups, needs, stage } = reading
  const [details, setDetails] = useState<Details>({})
  const [typed, setTyped] = useState<Record<string, string>>({})
  if (stage.at !== 'files') return null
  const { opening, tried } = stage
  const files = groups.flatMap((g) => g.files)
  const left = files.filter((f) => f.state === 'waiting' || f.state === 'locked')
  const read = files.filter((f) => f.state === 'read').length
  const mail = files.some((f) => f.name === null)
  const ready = groups.some((g) => typed[g.key]?.trim()) || needs.some((n) => details[n.field]?.trim())
  const set = (field: FieldId, v: string) => setDetails((d) => ({ ...d, [field]: v }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!opening) void reading.open(details, typed)
  }

  const title = opening
    ? `Opening ${count(opening.of, 'statement')}`
    : tried
      ? left.length
        ? `${count(left.length, 'statement')} ${left.length === 1 ? 'is' : 'are'} still locked`
        : 'Done, with a few left out'
      : `We found ${count(files.length, 'statement')}`
  const lead = opening
    ? 'Each file is opened and read here, in your browser.'
    : tried
      ? left.length
        ? `${read ? `The other ${read === 1 ? 'one is' : `${read} are`} read and saved. ` : ''}${mail ? 'Check the details against what the bank’s email says, or type the password itself.' : 'Tell us the bank, and we will ask only for what its password is made of.'}`
        : `${count(read, 'statement')} read. Here is what happened to the rest.`
      : 'They are locked, and each bank makes its password from details you know. Type each detail once. It opens the files here, in your browser, and is never saved.'

  return (
    <div className="mo-unlock">
      <div className="mo-unlock__head">
        <h1 className="pm-h1" aria-live="polite">{title}</h1>
        <p className="pm-lead">{lead}</p>
      </div>
      <form className="mo-unlock__body" onSubmit={submit} autoComplete="on">
        <div className="mo-unlock__side">
          {opening ? (
            <div className="pm-panel mo-form">
              <div className="mo-progress" role="progressbar" aria-label="Statements opened" aria-valuemin={0} aria-valuemax={opening.of} aria-valuenow={opening.done}><span style={{ transform: `scaleX(${opening.of ? opening.done / opening.of : 0})` }} /></div>
              <p className="mo-form__note">{opening.done} of {opening.of} done</p>
            </div>
          ) : (
            <div className="pm-panel mo-form">
              {needs.map((n, i) => <FieldFor key={n.field} need={n} value={details[n.field] ?? ''} onChange={(v) => set(n.field, v)} first={i === 0 && !tried} />)}
              {left.length ? <button type="submit" className="pm-btn" disabled={!ready}>{tried ? 'Try again' : `Open ${count(left.length, 'statement')}`}</button> : null}
              {tried ? <button type="button" className={left.length ? 'pm-btn pm-btn--quiet' : 'pm-btn'} onClick={onDone}>{read ? 'See your money' : 'Go back'}</button> : null}
              {!tried ? <p className="mo-form__note">You can leave one empty. The files it opens will wait.</p> : null}
              {!tried ? <button type="button" className="pm-textbtn mo-form__leave" onClick={onDone}>Not now</button> : null}
            </div>
          )}
        </div>
        <div className="mo-found__col">
        <ul className="pm-panel mo-found">
          {groups.map((g) => (
            <GroupRow key={g.key} g={g} tried={tried} opening={opening !== null} typed={typed[g.key] ?? ''} onType={(v) => setTyped((t) => ({ ...t, [g.key]: v }))} onSource={(s) => reading.setSource(g.files[0].id, s)} />
          ))}
        </ul>
        {tried && left.length ? (
          <div className="pm-panel mo-other">
            <p><strong>Still locked?</strong> Your bank’s website or app can also give the same statement as a CSV file, with no password on it. Look for “Download” beside your account’s transactions.</p>
            <ChoosePdfs onChoose={(files) => void reading.choose([...files])} className="pm-btn pm-btn--quiet pm-btn--sm">Choose a CSV instead</ChoosePdfs>
          </div>
        ) : null}
        </div>
      </form>
    </div>
  )
}

/** While a mailbox is searched. */
export function Finding() {
  return (
    <div className="mo-unlock">
      <div className="mo-unlock__head">
        <h1 className="pm-h1" role="status">Looking for your statements</h1>
        <p className="pm-lead">Searching 13 months of email from your banks, and five years of NSDL and CDSL statements. This takes a few seconds.</p>
      </div>
      <div className="mo-progress mo-progress--busy" aria-hidden><span /></div>
    </div>
  )
}
