import localFont from 'next/font/local'

// Self-hosted from @fontsource-variable (the build cannot reach Google Fonts).
// Instrument Sans: one crisp grotesk for everything, with width (75 to 100) and
// weight (400 to 700) axes and true tabular figures for points and miles.
// See docs/DESIGN.md.
export const brandFont = localFont({
  src: [
    { path: '../../../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-standard-normal.woff2', style: 'normal', weight: '400 700' },
  ],
  variable: '--font-g-text',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
  adjustFontFallback: 'Arial',
  declarations: [{ prop: 'font-stretch', value: '75% 100%' }],
})
