'use client'

import { useRef, useState, type FormEvent } from 'react'
import { showToast } from '@/components/ui/Toast'
import { lockBackup, openBackup } from '@/lib/money/backup'
import type { MoneyState } from '@/lib/money/money-state'
import { useRegion } from './region'

const LEAST = 8

/** A locked copy of everything, to keep or to move to another browser. */
export function Backup({ state, onRestore }: { state: MoneyState; onRestore(kept: MoneyState): void }) {
  const region = useRegion().id
  const [mode, setMode] = useState<'save' | 'open' | null>(null)
  const [password, setPassword] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const close = () => {
    setMode(null)
    setPassword('')
    setFile(null)
    setProblem(null)
  }
  const go = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setProblem(null)
    if (mode === 'save') {
      const url = URL.createObjectURL(new Blob([await lockBackup(state, password)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `money-backup-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      showToast({ text: 'Saved. Without the password no one can open it, and that includes us.' })
      close()
    } else if (file) {
      const opened = await openBackup(await file.text(), password, region)
      if (opened.ok) {
        onRestore(opened.state)
        showToast({ text: 'Your backup is open.' })
        close()
      } else setProblem(opened.why === 'password' ? 'That password does not open this file.' : opened.why === 'elsewhere' ? `That backup is from the ${region === 'us' ? 'Indian' : 'American'} version.` : 'That is not a backup from this page.')
    }
    setBusy(false)
  }
  if (!mode) {
    return (
      <div className="mo-acc__acts">
        <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setMode('save')}>Save a locked backup</button>
        <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setMode('open')}>Open a backup</button>
      </div>
    )
  }
  return (
    <form className="mo-acc__acts mo-backup" onSubmit={go}>
      {mode === 'open' ? (
        <>
          <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => field.current?.click()}>{file ? file.name : 'Choose the file'}</button>
          <input ref={field} type="file" hidden accept=".json,application/json" aria-label="Backup file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </>
      ) : null}
      <div className="mo-field">
        <label className="pm-fieldlabel" htmlFor="backup-pass">{mode === 'save' ? `A password for it, ${LEAST} letters or more` : 'Its password'}</label>
        <input id="backup-pass" type="password" className="pm-input" autoComplete={mode === 'save' ? 'new-password' : 'off'} value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <button className="pm-btn pm-btn--sm" disabled={busy || (mode === 'save' ? password.length < LEAST : !file || !password)}>{busy ? 'One moment' : mode === 'save' ? 'Save it' : 'Replace what is here'}</button>
      <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={close}>Cancel</button>
      {problem ? <p className="mo-note" role="alert">{problem}</p> : null}
    </form>
  )
}
