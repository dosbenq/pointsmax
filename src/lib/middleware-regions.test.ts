// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { middleware } from '../../middleware'

async function visit(path: string, headers: Record<string, string> = {}) {
  const res = await middleware(new NextRequest(`https://pointsmax.test${path}`, { headers }))
  return { status: res.status, location: res.headers.get('location') }
}

describe('US edition is hidden', () => {
  it('sends the root to /in, whatever the visitor country', async () => {
    for (const country of [undefined, 'US', 'IN']) {
      const res = await visit('/', country ? { 'x-vercel-ip-country': country } : {})
      expect(res.status).toBe(307)
      expect(new URL(res.location ?? '').pathname).toBe('/in')
    }
  })

  it('sends /us and /us/... to the /in equivalent with a temporary redirect', async () => {
    for (const [from, to] of [
      ['/us', '/in'],
      ['/us/profile', '/in/profile'],
      ['/us/trips/abc', '/in/trips/abc'],
    ]) {
      const res = await visit(from)
      expect(res.status).toBe(307)
      expect(new URL(res.location ?? '').pathname).toBe(to)
    }
  })

  it('leaves /in, paths that merely start with "us", and the API alone', async () => {
    for (const path of ['/in', '/in/profile', '/usage', '/api/health']) {
      const res = await visit(path)
      expect(res.status).toBe(200)
      expect(res.location).toBeNull()
    }
  })
})
