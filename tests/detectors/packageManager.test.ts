import { describe, it, expect } from 'vitest'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { detectPackageManager } from '../../src/detectors/packageManager.js'

const fixtures = join(fileURLToPath(import.meta.url), '../../fixtures')

describe('detectPackageManager', () => {
  it('detects pnpm from pnpm-lock.yaml', async () => {
    const result = await detectPackageManager(join(fixtures, 'fixture-pnpm'))
    expect(result).toEqual({ value: 'pnpm', source: 'lockfile' })
  })

  it('detects yarn from yarn.lock', async () => {
    const result = await detectPackageManager(join(fixtures, 'fixture-yarn'))
    expect(result).toEqual({ value: 'yarn', source: 'lockfile' })
  })

  it('detects npm from package-lock.json', async () => {
    const result = await detectPackageManager(join(fixtures, 'fixture-npm'))
    expect(result).toEqual({ value: 'npm', source: 'lockfile' })
  })

  it('defaults to npm when no lockfile found', async () => {
    const result = await detectPackageManager(join(fixtures, 'fixture-minimal'))
    expect(result).toEqual({ value: 'npm', source: 'default' })
  })
})
