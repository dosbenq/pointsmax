import { NextResponse } from 'next/server'

// Answers uptime checks. The site is static, so "up" means the server responds.
export const dynamic = 'force-dynamic'

export function GET() {
  return NextResponse.json(
    { ok: true, version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'dev' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
