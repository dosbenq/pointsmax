import { NextResponse, type NextRequest } from 'next/server'
import { applySecurityHeaders } from '@/lib/security-headers'

const CORS_METHODS = 'GET,POST,PUT,PATCH,DELETE,OPTIONS'
const CORS_HEADERS = 'Content-Type, Authorization, X-Requested-With, X-Request-Id'

function toOrigin(value: string): string | null {
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

function getAllowedCorsOrigins(): Set<string> {
  const origins = new Set<string>()
  const appOrigin = toOrigin(process.env.NEXT_PUBLIC_APP_URL ?? '')
  if (appOrigin) origins.add(appOrigin)

  const raw = process.env.CORS_ALLOWED_ORIGINS ?? ''
  for (const part of raw.split(',')) {
    const normalized = toOrigin(part.trim())
    if (normalized) origins.add(normalized)
  }

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000')
    origins.add('http://127.0.0.1:3000')
  }
  return origins
}

const ALLOWED_CORS_ORIGINS = getAllowedCorsOrigins()

function appendCorsHeaders(
  response: NextResponse,
  requestOrigin: string | null,
  includeCredentials = true,
): void {
  if (!requestOrigin) return
  if (!ALLOWED_CORS_ORIGINS.has(requestOrigin)) return

  response.headers.set('Access-Control-Allow-Origin', requestOrigin)
  response.headers.set('Access-Control-Allow-Methods', CORS_METHODS)
  response.headers.set('Access-Control-Allow-Headers', CORS_HEADERS)
  response.headers.set('Access-Control-Max-Age', '86400')
  response.headers.set('Vary', 'Origin')
  if (includeCredentials) {
    response.headers.set('Access-Control-Allow-Credentials', 'true')
  }
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const requestOrigin = request.headers.get('origin')
  const requestId =
    request.headers.get('x-request-id') ??
    request.headers.get('x-vercel-id') ??
    crypto.randomUUID()
  const forwardedHeaders = new Headers(request.headers)
  forwardedHeaders.set('x-request-id', requestId)

  // next.config.ts sets skipTrailingSlashRedirect for the PostHog proxy (/ingest is
  // excluded from this middleware); keep the usual /path/ -> /path redirect elsewhere.
  if (pathname.length > 1 && pathname.endsWith('/')) {
    // A plain URL: NextURL would put the trailing slash back when serialised.
    const url = new URL(request.url)
    url.pathname = pathname.replace(/\/+$/, '') || '/'
    return NextResponse.redirect(url, 308)
  }

  if (pathname.startsWith('/api/')) {
    if (request.method === 'OPTIONS') {
      if (requestOrigin && !ALLOWED_CORS_ORIGINS.has(requestOrigin)) {
        const denied = NextResponse.json({ error: { code: 'FORBIDDEN', message: 'Origin not allowed' } }, { status: 403 })
        denied.headers.set('x-request-id', requestId)
        return applySecurityHeaders(denied)
      }
      const preflight = new NextResponse(null, { status: 204 })
      appendCorsHeaders(preflight, requestOrigin, true)
      preflight.headers.set('x-request-id', requestId)
      return preflight
    }

    const response = NextResponse.next({ request: { headers: forwardedHeaders } })
    appendCorsHeaders(response, requestOrigin, true)
    response.headers.set('x-request-id', requestId)
    return applySecurityHeaders(response)
  }

  // Sign-in sessions are cookies checked by the API routes themselves
  // (Better Auth), so pages need no per-request session refresh here.
  const response = NextResponse.next({ request: { headers: forwardedHeaders } })
  response.headers.set('x-request-id', requestId)

  // ── Regional Redirection Logic ────────────────────────────────
  // India only for now: the US edition is hidden, not deleted. Temporary
  // (307) redirects, so the US pages can come back.
  if (pathname === '/') {
    const url = request.nextUrl.clone()
    url.pathname = '/in'
    return applySecurityHeaders(NextResponse.redirect(url, 307))
  }
  if (pathname === '/us' || pathname.startsWith('/us/')) {
    const url = request.nextUrl.clone()
    url.pathname = `/in${pathname.slice('/us'.length)}`
    return applySecurityHeaders(NextResponse.redirect(url, 307))
  }
  return applySecurityHeaders(response)
}

export const config = {
  matcher: [
    // ingest/ is the PostHog proxy (next.config.ts rewrites); it needs no auth or headers.
    '/((?!_next/static|_next/image|ingest/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
