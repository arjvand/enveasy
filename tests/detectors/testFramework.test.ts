import { describe, it, expect } from 'vitest'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { mkdtemp, writeFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { detectTestFramework } from '../../src/detectors/testFramework.js'

const fixtures = join(fileURLToPath(import.meta.url), '../../fixtures')

describe('detectTestFramework', () => {
  it('detects vitest from config file', async () => {
    const result = await detectTestFramework(join(fixtures, 'fixture-full-ts'))
    expect(result).toEqual({ value: 'vitest', source: 'config-file' })
  })

  it('detects jest from package.json devDependencies', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'enveasy-test-'))
    try {
      await writeFile(
        join(dir, 'package.json'),
        JSON.stringify({ devDependencies: { jest: '^29.0.0' } }),
      )
      const result = await detectTestFramework(dir)
      expect(result).toEqual({ value: 'jest', source: 'package.json' })
    } finally {
      await rm(dir, { recursive: true })
    }
  })

  it('returns null when no test framework found', async () => {
    const result = await detectTestFramework(join(fixtures, 'fixture-minimal'))
    expect(result).toEqual({ value: null, source: null })
  })
})
