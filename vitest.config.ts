/// <reference types="vitest" />
import { configDefaults, defineConfig } from 'vitest/config'
import path from 'path'
import react from '@vitejs/plugin-react'

const exclude = [...configDefaults.exclude, '**/node_modules/**', '.claude/**']

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    globals: true,
    setupFiles: './vitest.setup.ts',
    css: false,
    exclude,
    // Component tests (*.test.tsx) get a DOM; everything else (the engine, the
    // data, config, scripts) runs in plain Node, which is several times faster
    // to start. A .ts test that needs a DOM says `// @vitest-environment jsdom`.
    projects: [
      { extends: true, test: { name: 'node', include: ['**/*.test.ts'], exclude, environment: 'node' } },
      { extends: true, test: { name: 'dom', include: ['**/*.test.tsx'], exclude, environment: 'jsdom' } },
    ],
  },
})
