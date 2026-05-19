import { describe, it, expect } from 'vitest'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { detectTypeScript } from '../../src/detectors/typescript.js'

const fixtures = join(fileURLToPath(import.meta.url), '../../fixtures')

describe('detectTypeScript', () => {
  it('detects tsconfig.json', async () => {
    const result = await detectTypeScript(join(fixtures, 'fixture-full-ts'))
    expect(result).toEqual({ value: true, source: 'tsconfig.json' })
  })

  it('returns false when no tsconfig.json', async () => {
    const result = await detectTypeScript(join(fixtures, 'fixture-minimal'))
    expect(result).toEqual({ value: false, source: null })
  })
})
