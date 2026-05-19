import { describe, it, expect } from 'vitest'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { mkdtemp, writeFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { detectDatabase } from '../../src/detectors/database.js'

const fixtures = join(fileURLToPath(import.meta.url), '../../fixtures')

describe('detectDatabase', () => {
  it('detects prisma from schema.prisma config file', async () => {
    const result = await detectDatabase(join(fixtures, 'fixture-full-ts'))
    expect(result).toEqual({ value: 'prisma', source: 'config-file' })
  })

  it('detects drizzle from package.json dependencies', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'enveasy-test-'))
    try {
      await writeFile(
        join(dir, 'package.json'),
        JSON.stringify({ dependencies: { 'drizzle-orm': '^0.29.0' } }),
      )
      const result = await detectDatabase(dir)
      expect(result).toEqual({ value: 'drizzle', source: 'package.json' })
    } finally {
      await rm(dir, { recursive: true })
    }
  })

  it('returns null when no database found', async () => {
    const result = await detectDatabase(join(fixtures, 'fixture-minimal'))
    expect(result).toEqual({ value: null, source: null })
  })
})
