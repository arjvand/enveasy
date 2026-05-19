import { describe, it, expect } from 'vitest'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { detectEnv } from '../../src/detectors/env.js'

const fixtures = join(fileURLToPath(import.meta.url), '../../fixtures')

describe('detectEnv', () => {
  it('reads keys from .env.example', async () => {
    const result = await detectEnv(join(fixtures, 'fixture-pnpm'))
    expect(result.source).toBe('.env.example')
    expect(result.keys).toEqual(['DATABASE_URL', 'STRIPE_SECRET_KEY', 'REDIS_URL'])
  })

  it('returns empty keys and null source when no env file found', async () => {
    const result = await detectEnv(join(fixtures, 'fixture-minimal'))
    expect(result).toEqual({ keys: [], source: null })
  })
})
