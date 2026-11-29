import { describe, expect, it } from 'vitest'
import { redactEntry, redactJsonText, redactUrl, redactValue } from '../src/redact.js'

describe('capture redaction', () => {
  it('removes personal fields but keeps flight data', () => {
    const out = redactValue({
      firstName: 'Asha',
      email: 'asha@example.com',
      membershipNumber: '123456789',
      passengers: [{ lastName: 'Rao', type: 'ADT' }],
      flights: [{ origin: 'DEL', destination: 'LHR', cabin: 'Business', miles: 57500, seatsLeft: 2 }],
    })
    expect(out.firstName).toBe('[redacted]')
    expect(out.email).toBe('[redacted]')
    expect(out.membershipNumber).toBe('[redacted]')
    expect(out.passengers[0]).toEqual({ lastName: '[redacted]', type: 'ADT' })
    expect(out.flights[0]).toEqual({ origin: 'DEL', destination: 'LHR', cabin: 'Business', miles: 57500, seatsLeft: 2 })
  })

  it('scrubs emails and tokens inside any string, keeping long ids matchable', () => {
    const id = 'A'.repeat(48)
    const out = redactValue({ note: 'contact asha@example.com', jwt: 'x eyJhbGciOi.eyJzdWIi.c2lnbmF0dXJl', a: id, b: id })
    expect(out.note).toBe('contact [email]')
    expect(out.jwt).toMatch(/^x \[token:[0-9a-f]{8}\]$/)
    expect(out.a).toMatch(/^\[id:[0-9a-f]{8}\]$/)
    expect(out.a).toBe(out.b)
  })

  it('handles non-JSON text and personal query parameters', () => {
    expect(redactJsonText('not json asha@example.com')).toBe('not json [email]')
    expect(redactUrl('https://www.airindia.com/api/search?origin=DEL&memberId=999')).toContain('memberId=%5Bredacted%5D')
    expect(redactUrl('https://www.airindia.com/api/search?origin=DEL&memberId=999')).toContain('origin=DEL')
  })

  it('never keeps the raw body or request', () => {
    const entry = redactEntry({ at: 't', page: '/p', method: 'POST', url: '/x', status: 200, request_body: '{"email":"a@b.co"}', body: '{"token":"secret"}' })
    expect(entry.request).toEqual({ email: '[redacted]' })
    expect(entry.response).toEqual({ token: '[redacted]' })
    expect(JSON.stringify(entry)).not.toContain('a@b.co')
  })
})
