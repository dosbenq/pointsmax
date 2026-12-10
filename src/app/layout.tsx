import type { Metadata } from 'next'
import './globals.css'
import { displayFont, textFont } from '@/components/guide/fonts'
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, siteOrigin } from '@/config/site'
import { createSafeJsonLdScript } from '@/lib/jsonld-sanitize'
import { Toaster } from '@/components/ui/Toast'
import { RouteChangeSignal } from '@/components/ui/view-transitions'
import { WalletPrepaint } from '@/lib/guide/store/prepaint'

const ORIGIN = siteOrigin()

export const metadata: Metadata = {
  metadataBase: new URL(ORIGIN),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_IN',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: ORIGIN,
  description: SITE_DESCRIPTION,
  inLanguage: 'en-IN',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${displayFont.variable} ${textFont.variable}`} suppressHydrationWarning>
      <head>
        <WalletPrepaint />
        {/* In <head>, so <body> holds only what React hydrates. */}
        <script type="application/ld+json" dangerouslySetInnerHTML={createSafeJsonLdScript(jsonLd)} />
      </head>
      <body className="bg-g-paper font-text text-g-ink antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-g-ink focus:px-4 focus:py-2 focus:text-g-paper focus:outline-none"
        >
          Skip to main content
        </a>
        {children}
        <Toaster />
        <RouteChangeSignal />
      </body>
    </html>
  )
}
