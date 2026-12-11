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
      <body className="flex min-h-screen items-center px-5 font-text antialiased">
        <main className="mx-auto w-full max-w-[640px]">
          <h1 className="pm-display">Something went wrong</h1>
          <p className="pm-lead mt-6">The page failed to load. Try again, or go back to the home page.</p>
          <div className="mt-8 flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={reset}
              className="pm-btn"
            >
              Try again
            </button>
            {/* A plain link: the app's router may be what failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="pm-textbtn">
              Home page
            </a>
          </div>
        </main>
      </body>
    </html>
  )
}
