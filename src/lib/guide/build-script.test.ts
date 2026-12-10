import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// The data build's own rules (cap parsing, reader-text checks, conflict rows)
// are tested in Python, next to the script. This runs those tests with the suite.
describe('research/build_guide_data.py', () => {
  it('passes its unit tests', () => {
    const script = path.join(process.cwd(), 'research', 'test_build_guide_data.py')
    const run = spawnSync('python3', ['-I', script], { encoding: 'utf8' })
    if (run.status !== 0) throw new Error(`Python tests failed:\n${run.stdout}\n${run.stderr}`)
    // unittest reports on stderr: "Ran N tests ... OK".
    const ran = Number(/Ran (\d+) tests?/.exec(run.stderr)?.[1] ?? 0)
    expect(ran).toBeGreaterThan(10)
    expect(run.stderr).toMatch(/\nOK\b/)
  }, 30_000)
})
