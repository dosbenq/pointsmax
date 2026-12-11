import type { Config } from 'tailwindcss'

// Utilities only for layout; colours and type come from src/styles/tokens.css.
const config: Config = {
  content: {
    relative: true,
    files: ['./src/components/**/*.{ts,tsx}', './src/app/**/*.{ts,tsx}'],
  },
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-g-text)', 'system-ui', 'sans-serif'],
        text: ['var(--font-g-text)', 'system-ui', 'sans-serif'],
      },
      maxWidth: { page: 'var(--pm-max)', measure: 'var(--pm-measure)' },
      colors: {
        bg: 'rgb(var(--pm-bg) / <alpha-value>)',
        fg: {
          DEFAULT: 'rgb(var(--pm-fg) / <alpha-value>)',
          soft: 'rgb(var(--pm-fg-soft) / <alpha-value>)',
          muted: 'rgb(var(--pm-fg-muted) / <alpha-value>)',
        },
        rule: 'rgb(var(--pm-rule) / <alpha-value>)',
        accent: 'rgb(var(--pm-accent) / <alpha-value>)',
      },
    },
  },
}

export default config
