'use client'

import { captureError } from '@/lib/monitoring/errors'
import { useEffect } from 'react'
import './globals.css'
import { displayFont, textFont } from '@/components/guide/fonts'

// Replaces the root layout when it fails, so it brings its own <html> and fonts.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    captureError(error)
  }, [error])

  return (
    <html lang="en-IN" className={`${displayFont.variable} ${textFont.variable}`}>
      <body className="flex min-h-screen items-center bg-g-paper px-5 font-text text-g-ink antialiased">
        <main className="mx-auto w-full max-w-[640px]">
          <p className="font-text text-g-eyebrow font-semibold uppercase text-g-ink-muted">Error</p>
          <h1 className="mt-5 font-display text-g-h1 font-light [font-variation-settings:'opsz'_144]">Something went wrong</h1>
          <p className="mt-6 text-g-lead text-g-ink-soft">The page failed to load. Try again, or go back to the home page.</p>
          <div className="mt-8 flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-11 items-center rounded-full bg-g-ink px-5 text-[0.9375rem] font-semibold text-g-paper transition-colors hover:bg-g-accent"
            >
              Try again
            </button>
            {/* A plain link: the app's router may be what failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold underline decoration-g-rule-strong underline-offset-[6px] hover:text-g-accent">
              Home page
            </a>
          </div>
        </main>
      </body>
    </html>
  )
}
