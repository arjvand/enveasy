import { describe, it, expect, vi, afterEach } from 'vitest'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { mkdtemp, rm, readFile, cp } from 'fs/promises'
import { tmpdir } from 'os'
import { runInit, type EnvEasyConfig } from '../../src/commands/init.js'

const fixtures = join(fileURLToPath(import.meta.url), '../../fixtures')

afterEach(() => {
  vi.restoreAllMocks()
})

async function makeTmpDir(fixture: string): Promise<string> {
  const tmp = await mkdtemp(join(tmpdir(), 'enveasy-init-'))
  await cp(join(fixtures, fixture), tmp, { recursive: true })
  return tmp
}

describe('runInit', () => {
  it('writes enveasy.json with detected values from pnpm fixture', async () => {
    const tmp = await makeTmpDir('fixture-pnpm')
    try {
      vi.spyOn(console, 'log').mockImplementation(() => {})
      await runInit({ force: true, cwd: tmp })

      const written = await readFile(join(tmp, 'enveasy.json'), 'utf8')
      const config = JSON.parse(written) as EnvEasyConfig
      expect(config.runtime.node).toBe('22.x')
      expect(config.packageManager).toBe('pnpm')
      expect(config.env).toContain('DATABASE_URL')
      expect(config.env).toContain('STRIPE_SECRET_KEY')
      expect(config.env).toContain('REDIS_URL')
      expect(config.commands.install).toBe('pnpm install')
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })

  it('writes enveasy.json with yarn and nvmrc values', async () => {
    const tmp = await makeTmpDir('fixture-yarn')
    try {
      vi.spyOn(console, 'log').mockImplementation(() => {})
      await runInit({ force: true, cwd: tmp })

      const written = await readFile(join(tmp, 'enveasy.json'), 'utf8')
      const config = JSON.parse(written) as EnvEasyConfig
      expect(config.runtime.node).toBe('20.x')
      expect(config.packageManager).toBe('yarn')
      expect(config.env).toEqual([])
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })

  it('uses lts as default node version in minimal fixture', async () => {
    const tmp = await makeTmpDir('fixture-minimal')
    try {
      vi.spyOn(console, 'log').mockImplementation(() => {})
      await runInit({ force: true, cwd: tmp })

      const written = await readFile(join(tmp, 'enveasy.json'), 'utf8')
      const config = JSON.parse(written) as EnvEasyConfig
      expect(config.runtime.node).toBe('lts')
      expect(config.packageManager).toBe('npm')
      expect(config.env).toEqual([])
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })

  it('writes new Phase 3 fields from fixture-full-ts', async () => {
    const tmp = await makeTmpDir('fixture-full-ts')
    try {
      vi.spyOn(console, 'log').mockImplementation(() => {})
      await runInit({ force: true, cwd: tmp })

      const written = await readFile(join(tmp, 'enveasy.json'), 'utf8')
      const config = JSON.parse(written) as EnvEasyConfig
      expect(config.typescript).toBe(true)
      expect(config.buildTool).toBe('vite')
      expect(config.testFramework).toBe('vitest')
      expect(config.database).toBe('prisma')
      expect(config.commands.setup).toBe('pnpm prisma migrate dev')
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })
})
