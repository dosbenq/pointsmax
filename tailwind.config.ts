import type { Config } from 'tailwindcss'

const config: Config = {
  content: {
    relative: true,
    files: ['./src/components/**/*.{ts,tsx}', './src/app/**/*.{ts,tsx}'],
  },
  theme: {
    extend: {
      // One serif for display, one sans for text (src/components/guide/fonts.ts).
      fontFamily: {
        display: ['var(--font-g-display)', 'Georgia', 'serif'],
        text: ['var(--font-g-text)', 'system-ui', 'sans-serif'],
      },
      // Type scale: fluid display sizes, fixed text sizes.
      fontSize: {
        'g-display': ['clamp(2.75rem, 1.5rem + 4.6vw, 5.25rem)', { lineHeight: '1.02', letterSpacing: '-0.02em' }],
        'g-h1': ['clamp(2.25rem, 1.6rem + 2.4vw, 3.75rem)', { lineHeight: '1.05', letterSpacing: '-0.015em' }],
        'g-h2': ['clamp(1.75rem, 1.4rem + 1.3vw, 2.5rem)', { lineHeight: '1.1', letterSpacing: '-0.01em' }],
        'g-h3': ['clamp(1.375rem, 1.25rem + 0.5vw, 1.625rem)', { lineHeight: '1.2', letterSpacing: '-0.005em' }],
        'g-figure': ['clamp(2.125rem, 1.5rem + 2.4vw, 3.5rem)', { lineHeight: '1', letterSpacing: '-0.02em' }],
        'g-lead': ['1.1875rem', { lineHeight: '1.6' }],
        'g-body': ['1.0625rem', { lineHeight: '1.7' }],
        'g-small': ['0.875rem', { lineHeight: '1.55' }],
        'g-eyebrow': ['0.75rem', { lineHeight: '1.2', letterSpacing: '0.14em' }],
      },
      // Warm paper, ink, one terracotta accent.
      colors: {
        g: {
          paper: '#F7F2EA',
          'paper-deep': '#EEE6D8',
          raised: '#FCFAF6',
          ink: '#1E1A16',
          'ink-soft': '#463F37',
          'ink-muted': '#6B6256',
          rule: '#DDD3C4',
          'rule-strong': '#C9BCA8',
          accent: '#A13F1D',
          'accent-deep': '#80301A',
          'accent-soft': '#F3E2D6',
          partial: '#7A5200',
          'partial-soft': '#F5E6C4',
        },
      },
    },
  },
}

export default config
