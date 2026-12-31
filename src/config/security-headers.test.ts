import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy, securityHeaders } from './security-headers'

function directives(csp: string): Record<string, string> {
  return Object.fromEntries(csp.split('; ').map((d) => [d.split(' ')[0], d]))
}

describe('Content-Security-Policy', () => {
  const prod = directives(contentSecurityPolicy({ dev: false }))

  it('allows the site itself, Sentry, the Gmail API, Microsoft sign-in and mail, and PostHog only through our own /ingest proxy', () => {
    expect(prod['default-src']).toBe("default-src 'self'")
    expect(prod['connect-src']).toBe("connect-src 'self' https://*.sentry.io https://gmail.googleapis.com https://graph.microsoft.com https://login.microsoftonline.com")
  })

  it('names no leftover third parties', () => {
    const csp = contentSecurityPolicy({ dev: false })
    for (const host of ['stripe', 'google.com', 'gstatic', 'posthog.com', 'supabase', 'https:;']) {
      expect(csp).not.toContain(host)
    }
  })

  it('blocks framing, plugins and foreign form targets', () => {
    expect(prod['frame-ancestors']).toBe("frame-ancestors 'none'")
    expect(prod['object-src']).toBe("object-src 'none'")
    expect(prod['form-action']).toBe("form-action 'self'")
  })

  it('loads scripts and fonts from the site only, and upgrades stray http requests in production', () => {
    expect(prod['script-src']).toBe("script-src 'self' 'unsafe-inline'")
    expect(prod['font-src']).toBe("font-src 'self'")
    expect(prod['upgrade-insecure-requests']).toBe('upgrade-insecure-requests')
    expect(directives(contentSecurityPolicy({ dev: true }))['upgrade-insecure-requests']).toBeUndefined()
  })

  it('allows eval only in development', () => {
    expect(prod['script-src']).not.toContain('unsafe-eval')
    expect(contentSecurityPolicy({ dev: true })).toContain("'unsafe-eval'")
  })
})

describe('securityHeaders', () => {
  it('sets exactly one CSP and HSTS only in production', () => {
    const prod = securityHeaders({ dev: false })
    expect(prod.filter((h) => h.key === 'Content-Security-Policy')).toHaveLength(1)
    expect(prod.map((h) => h.key)).toContain('Strict-Transport-Security')
    expect(securityHeaders({ dev: true }).map((h) => h.key)).not.toContain('Strict-Transport-Security')
  })
})
