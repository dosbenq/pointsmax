import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// The data build's own rules (cap parsing, reader-text checks, conflict rows)
// are tested in Python, next to the script. This runs those tests with the suite.
describe('research/build_guide_data.py', () => {
  it('passes its unit tests', () => {
    const script = path.join(process.cwd(), 'research', 'test_build_guide_data.py')
    let output = ''
    try {
      output = execFileSync('python3', ['-I', script], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      const e = error as { stdout?: string; stderr?: string }
      throw new Error(`Python tests failed:\n${e.stdout ?? ''}\n${e.stderr ?? ''}`)
    }
    expect(output).toBeDefined()
  }, 30_000)
})
