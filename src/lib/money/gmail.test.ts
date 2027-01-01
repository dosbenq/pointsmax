import { describe, expect, it, vi } from 'vitest'
import { fromBase64Url, inTurn, MailError } from './mail'
import { fetchPdf, findStatements, readMessage, readSignIn, signInUrl, statementQueries } from './gmail'

const b64 = (t: string) => Buffer.from(t).toString('base64url')
const message = (over: { id?: string; from?: string; subject?: string; file?: string; mime?: string; day?: string; body?: string } = {}) => ({
  id: over.id ?? 'm1',
  internalDate: String(Date.parse(`${over.day ?? '2026-12-03'}T06:00:00Z`)),
  payload: {
    headers: [
      { name: 'From', value: over.from ?? 'A Bank <statement@idfcfirst.bank.in>' },
      { name: 'Subject', value: over.subject ?? 'Your Account Statement for the month of November 2026' },
    ],
    parts: [
      { mimeType: 'multipart/alternative', parts: [{ mimeType: 'text/html', body: { data: b64(over.body ?? '<style>p{}</style><p>Your password is your birth date in <b>ddmmyyyy</b> format.</p><p>Bye</p>') } }] },
      { mimeType: over.mime ?? 'application/octet-stream', filename: over.file ?? '1234.pdf', body: { attachmentId: 'a1', size: 10 } },
    ],
  },
})

describe('sign-in with Google', () => {
  it('asks to read mail and nothing else, and carries the one-time state', () => {
    const q = new URL(signInUrl('https://example.test/money', 'once', 'client')).searchParams
    expect(q.get('scope')).toBe('https://www.googleapis.com/auth/gmail.readonly')
    expect(q.get('response_type')).toBe('token')
    expect(q.get('redirect_uri')).toBe('https://example.test/money')
    expect(q.get('state')).toBe('once')
  })

  const scope = 'scope=https://www.googleapis.com/auth/gmail.readonly'
  it('accepts an answer only with the state it sent', () => {
    expect(readSignIn(`#access_token=t&state=once&${scope}`, 'once')).toEqual({ ok: true, token: 't' })
    expect(readSignIn(`#access_token=t&state=other&${scope}`, 'once')).toEqual({ ok: false, why: 'failed' })
    expect(readSignIn(`#access_token=t&state=once&${scope}`, null)).toEqual({ ok: false, why: 'failed' })
  })

  it('knows a refusal, an unticked permission, and an ordinary visit', () => {
    expect(readSignIn('#error=access_denied&state=once', 'once')).toEqual({ ok: false, why: 'refused' })
    expect(readSignIn('#access_token=t&state=once&scope=openid', 'once')).toEqual({ ok: false, why: 'no-mail' })
    expect(readSignIn('#trips', 'once')).toBeNull()
  })
})

describe('recognising statement emails', () => {
  it('reads the bank, the day and how the file is locked', () => {
    expect(readMessage(message())).toEqual({ id: 'm1/1234.pdf', message: 'm1', attachment: 'a1', source: 'idfc', date: '2026-12-03', hint: 'Your password is your birth date in ddmmyyyy format.' })
  })

  it('takes a PDF by its name, whatever type the bank gives it', () => {
    expect(readMessage(message({ from: 'NSDL-CAS@nsdl.co.in', subject: 'Your NSDL CAS - October 2026', file: 'NSDLe-CAS_OCT_2026.PDF', mime: 'bin' }))?.source).toBe('nsdl')
  })

  it.each([
    ['a card statement', { subject: 'Your Credit Card Statement' }],
    ["a card statement from the bank's card desk", { from: 'cc.statements@axis.bank.in', subject: 'Statement for October' }],
    ['a policy', { subject: 'Your policy statement' }],
    ['someone forwarding one', { from: 'friend@example.com' }],
    ['a look-alike domain', { from: 'statement@idfcfirst.bank.in.example.com' }],
    ['a pension statement from the depository', { from: 'cra@nsdl.co.in', subject: 'Monthly Transaction Statement of your NPS account' }],
    ['a picture', { file: 'offer.png' }],
    ['another PDF', { subject: 'New branch near you', file: 'leaflet.pdf' }],
  ])('leaves out %s', (_, over) => {
    expect(readMessage(message(over))).toBeNull()
  })
})

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe('fetching from Gmail', () => {
  it('follows pages, skips what was read before and keeps every depository statement but one fund statement', async () => {
    const mails: Record<string, unknown> = {
      m1: message({ id: 'm1' }),
      m2: message({ id: 'm2', day: '2026-11-03' }),
      m3: message({ id: 'm3', from: 'nsdl-cas@nsdl.co.in', subject: 'Your NSDL CAS', day: '2026-11-08' }),
      m4: message({ id: 'm4', from: 'nsdl-cas@nsdl.co.in', subject: 'Your NSDL CAS', day: '2026-08-09' }),
      m5: message({ id: 'm5', from: 'a@camsonline.com', subject: 'Your account statement', day: '2026-07-09' }),
      m6: message({ id: 'm6', from: 'a@camsonline.com', subject: 'Your account statement', day: '2026-06-09' }),
    }
    const asked: string[] = []
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer t')
      const u = new URL(url)
      if (u.pathname.endsWith('/messages')) {
        asked.push(u.searchParams.get('q')!)
        return u.searchParams.get('pageToken') ? answer({ messages: ['m3', 'm4', 'm5', 'm6'].map((id) => ({ id })) }) : answer({ messages: [{ id: 'm1' }, { id: 'm2' }], nextPageToken: 'p2' })
      }
      return answer(mails[u.pathname.split('/').at(-1)!])
    }) as unknown as typeof fetch
    const found = await findStatements('t', new Set(['m2/1234.pdf']), fetcher)
    expect(found.map((f) => f.message)).toEqual(['m1', 'm3', 'm4', 'm5'])
    expect([...new Set(asked)]).toEqual(statementQueries())
    // The latest fund statement was read before: the older one does not take its place.
    expect((await findStatements('t', new Set(['m5/1234.pdf']), fetcher)).map((f) => f.message)).not.toContain('m6')
    expect(statementQueries()[0]).toContain('filename:pdf newer_than:13m from:(hdfcbank.bank.in OR ')
  })

  it('downloads the file as bytes', async () => {
    const bytes = new Uint8Array([37, 80, 68, 70, 255, 254])
    const fetcher = (async () => answer({ data: Buffer.from(bytes).toString('base64url') })) as unknown as typeof fetch
    expect(await fetchPdf('t', readMessage(message())!, fetcher)).toEqual(bytes)
    expect(fromBase64Url('')).toEqual(new Uint8Array())
  })

  it('says why it could not', async () => {
    const saying = (status: number) => (async () => answer({}, status)) as unknown as typeof fetch
    await expect(findStatements('t', new Set(), saying(401))).rejects.toMatchObject({ why: 'expired' })
    await expect(findStatements('t', new Set(), saying(403))).rejects.toMatchObject({ why: 'denied' })
    await expect(findStatements('t', new Set(), (async () => { throw new TypeError('x') }) as unknown as typeof fetch)).rejects.toBeInstanceOf(MailError)
  })

  it('works through a list a few at a time, in order', async () => {
    let [running, most] = [0, 0]
    const out = await inTurn([1, 2, 3, 4, 5, 6], async (n) => {
      most = Math.max(most, ++running)
      await new Promise((r) => setTimeout(r, 1))
      running--
      return n * 2
    }, 2)
    expect(out).toEqual([2, 4, 6, 8, 10, 12])
    expect(most).toBe(2)
  })
})
