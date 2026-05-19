import { describe, it, expect, afterEach } from 'vitest'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { mkdtemp, writeFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { detectBuildTool } from '../../src/detectors/buildTool.js'

const fixtures = join(fileURLToPath(import.meta.url), '../../fixtures')

describe('detectBuildTool', () => {
  it('detects vite from config file', async () => {
    const result = await detectBuildTool(join(fixtures, 'fixture-full-ts'))
    expect(result).toEqual({ value: 'vite', source: 'config-file' })
  })

  it('detects vite from package.json devDependencies', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'enveasy-test-'))
    try {
      await writeFile(
        join(dir, 'package.json'),
        JSON.stringify({ devDependencies: { vite: '^5.0.0' } }),
      )
      const result = await detectBuildTool(dir)
      expect(result).toEqual({ value: 'vite', source: 'package.json' })
    } finally {
      await rm(dir, { recursive: true })
    }
  })

  it('returns null when no build tool found', async () => {
    const result = await detectBuildTool(join(fixtures, 'fixture-minimal'))
    expect(result).toEqual({ value: null, source: null })
  })
})
