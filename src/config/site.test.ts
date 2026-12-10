import { afterEach, describe, expect, it } from 'vitest'
import { siteOrigin } from './site'

const KEYS = ['NEXT_PUBLIC_APP_URL', 'VERCEL_PROJECT_PRODUCTION_URL', 'PORT'] as const
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]))

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

function setEnv(values: Partial<Record<(typeof KEYS)[number], string>>) {
  for (const k of KEYS) delete process.env[k]
  Object.assign(process.env, values)
}

describe('siteOrigin', () => {
  it('uses NEXT_PUBLIC_APP_URL, reduced to its origin', () => {
    setEnv({ NEXT_PUBLIC_APP_URL: 'https://points.example/some/path', VERCEL_PROJECT_PRODUCTION_URL: 'other.example' })
    expect(siteOrigin()).toBe('https://points.example')
  })

  it('falls back to the Vercel production domain', () => {
    setEnv({ VERCEL_PROJECT_PRODUCTION_URL: 'points.vercel.app' })
    expect(siteOrigin()).toBe('https://points.vercel.app')
  })

  it('ignores a value that is not an http(s) URL', () => {
    setEnv({ NEXT_PUBLIC_APP_URL: 'javascript:alert(1)', PORT: '4010' })
    expect(siteOrigin()).toBe('http://localhost:4010')
  })

  it('defaults to localhost:3000', () => {
    setEnv({})
    expect(siteOrigin()).toBe('http://localhost:3000')
  })
})
