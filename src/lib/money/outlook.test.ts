import { describe, expect, it, vi } from 'vitest'
import { challengeOf, fetchPdf, findStatements, finishSignIn, listUrl, signInUrl } from './outlook'

const answer = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers })
const NOW = new Date('2026-12-31T06:00:00Z')

describe('sign-in with Microsoft', () => {
  it('asks a personal account to let the page read mail, and nothing else', () => {
    const url = new URL(signInUrl('https://example.test/money', 'once', 'challenge', 'client'))
    expect(url.pathname).toBe('/consumers/oauth2/v2.0/authorize')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ client_id: 'client', response_type: 'code', response_mode: 'fragment', scope: 'https://graph.microsoft.com/Mail.Read', state: 'once', code_challenge: 'challenge', code_challenge_method: 'S256' })
  })

  it('makes the challenge the way the standard does (RFC 7636, appendix B)', async () => {
    expect(await challengeOf('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
  })

  const back = 'https://example.test/money'
  it('swaps the code for the access, with the secret and no client secret', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => answer({ access_token: 't', scope: 'https://graph.microsoft.com/Mail.Read' }))
    expect(await finishSignIn('#code=c&state=once', 'once secret', back, fetcher, 'client')).toEqual({ ok: true, token: 't' })
    expect(fetcher.mock.calls[0][0]).toBe('https://login.microsoftonline.com/consumers/oauth2/v2.0/token')
    expect(Object.fromEntries(fetcher.mock.calls[0][1]!.body as URLSearchParams)).toEqual({ client_id: 'client', grant_type: 'authorization_code', code: 'c', redirect_uri: back, code_verifier: 'secret', scope: 'https://graph.microsoft.com/Mail.Read' })
  })

  it('sends nothing for an answer it did not ask for, or a refusal', async () => {
    const fetcher = vi.fn() as unknown as typeof fetch
    expect(await finishSignIn('#code=c&state=other', 'once secret', back, fetcher)).toEqual({ ok: false, why: 'failed' })
    expect(await finishSignIn('#code=c&state=once', null, back, fetcher)).toEqual({ ok: false, why: 'failed' })
    expect(await finishSignIn('#error=access_denied&state=once', 'once secret', back, fetcher)).toEqual({ ok: false, why: 'refused' })
    expect(await finishSignIn('#error=server_error&state=once', 'once secret', back, fetcher)).toEqual({ ok: false, why: 'failed' })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('knows a swap that failed, and access without mail', async () => {
    const finish = (r: Response) => finishSignIn('#code=c&state=once', 'once secret', back, (async () => r) as unknown as typeof fetch)
    expect(await finish(answer({ error: 'invalid_request' }, 400))).toEqual({ ok: false, why: 'failed' })
    expect(await finish(answer({ access_token: 't', scope: 'openid Mail.ReadBasic' }))).toEqual({ ok: false, why: 'no-mail' })
    expect(await finish(answer({ access_token: 't', scope: 'openid Mail.Read' }))).toEqual({ ok: true, token: 't' })
    expect(await finish(answer({ access_token: 't' }))).toEqual({ ok: true, token: 't' })
  })
})

const mail = (id: string, day: string, from: string, subject: string) => ({ id, internetMessageId: `<${id}@bank>`, subject, receivedDateTime: `${day}T06:00:00Z`, from: { emailAddress: { address: from } } })

function mailbox(pages: ReturnType<typeof mail>[][], names: Record<string, string[]> = {}) {
  const asked: string[] = []
  let [running, most] = [0, 0]
  const fetcher = (async (url: string, init?: RequestInit) => {
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer t')
    asked.push(url)
    most = Math.max(most, ++running)
    await new Promise((r) => setTimeout(r, 1))
    running--
    const u = new URL(url)
    const [, id, files] = u.pathname.match(/\/messages\/([^/]+)(\/attachments)?/) ?? []
    if (files) return answer({ value: (names[id] ?? ['logo.png', '1234.pdf']).map((name, i) => ({ id: `a${i}`, name })) })
    if (id) return answer({ body: { content: 'Your password is your birth date in ddmmyyyy format.' } })
    const at = Number(u.searchParams.get('page') ?? 0)
    return answer({ value: pages[at], ...(pages[at + 1] ? { '@odata.nextLink': `https://graph.microsoft.com/v1.0/me/messages?page=${at + 1}` } : {}) })
  }) as unknown as typeof fetch
  return { fetcher, asked, most: () => most }
}

describe('finding statements in Outlook', () => {
  it('lists emails with a file from five years, with no words from inside them', () => {
    const q = new URL(listUrl(NOW)).searchParams
    expect(q.get('$filter')).toBe('receivedDateTime ge 2021-12-31T06:00:00Z and hasAttachments eq true')
    expect(q.get('$orderby')).toBe('receivedDateTime desc')
    expect(q.get('$select')).not.toMatch(/body/i)
  })

  it('follows pages, opens only what the banks sent, and keeps old statements from depositories alone', async () => {
    const box = mailbox([
      [mail('m1', '2026-12-03', 'statement@idfcfirst.bank.in', 'Your account statement'), mail('friend', '2026-12-02', 'friend@example.com', 'Bank statement')],
      [mail('m2', '2025-06-03', 'statement@idfcfirst.bank.in', 'Your account statement'), mail('m3', '2023-06-03', 'nsdl-cas@nsdl.co.in', 'Your NSDL CAS')],
      [mail('m4', '2026-11-03', 'cards@axis.bank.in', 'Your Credit Card Statement'), mail('m5', '2026-11-02', 'statement@idfcfirst.bank.in', 'Your account statement')],
    ], { m5: ['photo.png'] })
    const found = await findStatements('t', new Set(), box.fetcher, NOW)
    expect(found.map((f) => f.message)).toEqual(['m1', 'm3'])
    expect(found[0]).toEqual({ id: 'outlook:<m1@bank>/1234.pdf', message: 'm1', attachment: 'a1', source: 'idfc', date: '2026-12-03', hint: 'Your password is your birth date in ddmmyyyy format.' })
    expect(box.asked.some((u) => /friend|m2/.test(u))).toBe(false)
    expect((await findStatements('t', new Set([found[0].id]), box.fetcher, NOW)).map((f) => f.message)).toEqual(['m3'])
  })

  it('never asks more than four questions at once, and counts an email in two folders once', async () => {
    const many = Array.from({ length: 12 }, (_, i) => mail(`m${i}`, `2026-11-${10 + i}`, 'statement@idfcfirst.bank.in', 'Your account statement'))
    const box = mailbox([[...many, { ...many[0], id: 'copy' }]])
    expect(await findStatements('t', new Set(), box.fetcher, NOW)).toHaveLength(12)
    expect(box.most()).toBe(4)
  })

  it('sends the access to Microsoft only', async () => {
    const fetcher = vi.fn(async () => answer({ value: [], '@odata.nextLink': 'https://elsewhere.example/next' }))
    await expect(findStatements('t', new Set(), fetcher as unknown as typeof fetch, NOW)).rejects.toMatchObject({ why: 'busy' })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('waits as long as Microsoft asks, unless that is too long', async () => {
    const twice = vi.fn().mockResolvedValueOnce(answer({}, 429, { 'retry-after': '0' })).mockResolvedValueOnce(answer({ value: [] }))
    expect(await findStatements('t', new Set(), twice as unknown as typeof fetch, NOW)).toEqual([])
    const long = vi.fn(async () => answer({}, 429, { 'retry-after': '300' }))
    await expect(findStatements('t', new Set(), long as unknown as typeof fetch, NOW)).rejects.toMatchObject({ why: 'busy' })
    expect(long).toHaveBeenCalledTimes(1)
  })

  it('downloads the file as bytes', async () => {
    const bytes = new Uint8Array([37, 80, 68, 70, 255, 254, 251])
    const fetcher = (async () => answer({ contentBytes: Buffer.from(bytes).toString('base64') })) as unknown as typeof fetch
    expect(await fetchPdf('t', { id: 'x', message: 'm', attachment: 'a', source: 'idfc', date: '2026-12-03', hint: null }, fetcher)).toEqual(bytes)
  })
})
