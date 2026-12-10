import localFont from 'next/font/local'

// Self-hosted from @fontsource-variable (the build cannot reach Google Fonts).
// Fraunces: a warm, high-contrast serif with an optical-size axis, for headlines.
export const displayFont = localFont({
  src: [
    { path: '../../../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2', style: 'normal', weight: '100 900' },
    { path: '../../../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-italic.woff2', style: 'italic', weight: '100 900' },
  ],
  variable: '--font-g-display',
  display: 'swap',
  fallback: ['Georgia', 'serif'],
})

// Inter: a clear text face with tabular figures for ratios and point counts.
export const textFont = localFont({
  src: [
    { path: '../../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', style: 'normal', weight: '100 900' },
  ],
  variable: '--font-g-text',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
})
