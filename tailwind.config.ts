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
        // v2: numbers as heroes, and the tracked label.
        'num-hero': ['clamp(3.75rem, 1.6rem + 8.4vw, 8.5rem)', { lineHeight: '0.92', letterSpacing: '-0.035em' }],
        'num-xl': ['clamp(2.75rem, 1.6rem + 4.2vw, 5rem)', { lineHeight: '0.95', letterSpacing: '-0.03em' }],
        'num-lg': ['clamp(2rem, 1.4rem + 2.2vw, 3.25rem)', { lineHeight: '1', letterSpacing: '-0.025em' }],
        'num-md': ['1.75rem', { lineHeight: '1', letterSpacing: '-0.02em' }],
        'num-sm': ['1.25rem', { lineHeight: '1.1', letterSpacing: '-0.01em' }],
        label: ['0.6875rem', { lineHeight: '1.2', letterSpacing: '0.16em' }],
      },
      spacing: {
        section: 'var(--pm-section)',
        'section-tight': 'var(--pm-section-tight)',
        gutter: 'var(--pm-gutter)',
      },
      maxWidth: { page: 'var(--pm-max)', measure: 'var(--pm-measure)' },
      borderRadius: { card: 'var(--pm-r-card)', pass: 'var(--pm-r-lg)' },
      boxShadow: {
        'elev-1': 'var(--pm-elev-1)',
        'elev-2': 'var(--pm-elev-2)',
        'elev-3': 'var(--pm-elev-3)',
        'elev-4': 'var(--pm-elev-4)',
        edge: 'var(--pm-edge)',
      },
      transitionTimingFunction: { pm: 'var(--pm-ease)', 'pm-in-out': 'var(--pm-ease-in-out)', spring: 'var(--pm-spring)' },
      transitionDuration: { ui: '150ms', card: '350ms', object: '450ms', 1: '120ms', 2: '200ms', 3: '300ms', 4: '420ms', 5: '500ms' },
      aspectRatio: { card: '1.586' },
      // v2 semantic colours: they follow the surface (Paper or Night). See src/styles/tokens.css.
      colors: {
        bg: { DEFAULT: 'rgb(var(--pm-bg) / <alpha-value>)', deep: 'rgb(var(--pm-bg-deep) / <alpha-value>)' },
        raised: 'rgb(var(--pm-raised) / <alpha-value>)',
        // Per-component accent tints (set --accent with accentStyle(); add class pm-accent).
        'acc-band': 'var(--accent-band)',
        'acc-border': 'var(--accent-border)',
        'acc-text': 'var(--accent-text)',
        'acc-solid': 'var(--accent-solid)',
        fg: {
          DEFAULT: 'rgb(var(--pm-fg) / <alpha-value>)',
          soft: 'rgb(var(--pm-fg-soft) / <alpha-value>)',
          muted: 'rgb(var(--pm-fg-muted) / <alpha-value>)',
        },
        rule: { DEFAULT: 'rgb(var(--pm-rule) / <alpha-value>)', strong: 'rgb(var(--pm-rule-strong) / <alpha-value>)' },
        accent: {
          DEFAULT: 'rgb(var(--pm-accent) / <alpha-value>)',
          strong: 'rgb(var(--pm-accent-strong) / <alpha-value>)',
          soft: 'rgb(var(--pm-accent-soft) / <alpha-value>)',
        },
        // Fixed palette, for the rare place a colour must not follow the surface.
        pm: {
          paper: 'rgb(var(--pm-c-paper) / <alpha-value>)',
          'paper-deep': 'rgb(var(--pm-c-paper-deep) / <alpha-value>)',
          ink: 'rgb(var(--pm-c-ink) / <alpha-value>)',
          night: 'rgb(var(--pm-c-night) / <alpha-value>)',
          'night-raised': 'rgb(var(--pm-c-night-raised) / <alpha-value>)',
          chalk: 'rgb(var(--pm-c-chalk) / <alpha-value>)',
          terracotta: 'rgb(var(--pm-c-terracotta) / <alpha-value>)',
          ember: 'rgb(var(--pm-c-ember) / <alpha-value>)',
          amber: 'rgb(var(--pm-c-amber) / <alpha-value>)',
          aubergine: 'rgb(var(--pm-c-aubergine) / <alpha-value>)',
          indigo: 'rgb(var(--pm-c-indigo) / <alpha-value>)',
          sage: 'rgb(var(--pm-c-sage) / <alpha-value>)',
          slate: 'rgb(var(--pm-c-slate) / <alpha-value>)',
        },
        // v1 names, kept while the feature agents move pages over.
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
