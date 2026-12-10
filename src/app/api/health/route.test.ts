// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { GET } from './route'

const savedSha = process.env.VERCEL_GIT_COMMIT_SHA

afterEach(() => {
  if (savedSha === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA
  else process.env.VERCEL_GIT_COMMIT_SHA = savedSha
})

describe('GET /api/health', () => {
  it('returns ok and the short commit, uncached', async () => {
    process.env.VERCEL_GIT_COMMIT_SHA = 'abc123def456'
    const res = GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(await res.json()).toEqual({ ok: true, version: 'abc123d' })
  })

  it('reports "dev" outside Vercel', async () => {
    delete process.env.VERCEL_GIT_COMMIT_SHA
    expect(await GET().json()).toEqual({ ok: true, version: 'dev' })
  })
})
