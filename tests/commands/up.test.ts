import { describe, it, expect, vi, afterEach } from 'vitest'
import { mkdtemp, rm, writeFile, cp, readFile } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { fileURLToPath } from 'url'
import { dirname } from 'path'

vi.mock('../../src/helpers/spawn.js', () => ({
  spawnCommand: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../../src/helpers/prompt.js', () => ({
  confirm: vi.fn().mockResolvedValue(true),
  promptValue: vi.fn().mockResolvedValue('test-value'),
}))

import { runUp } from '../../src/commands/up.js'
import { spawnCommand } from '../../src/helpers/spawn.js'
import { promptValue } from '../../src/helpers/prompt.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const fixtures = join(__dirname, '..', 'fixtures')

async function makeTmpDir(fixture: string): Promise<string> {
  const tmp = await mkdtemp(join(tmpdir(), 'enveasy-up-'))
  await cp(join(fixtures, fixture), tmp, { recursive: true })
  return tmp
}

describe('runUp', () => {
  afterEach(() => {
    // Restore only spyOn'd spies, not module-level vi.mock() functions
    vi.restoreAllMocks()
    // Re-initialize module mocks that may have been restored
    vi.mocked(spawnCommand).mockResolvedValue(undefined)
    vi.mocked(promptValue).mockResolvedValue('test-value')
  })

  it('exits 1 with actionable message when enveasy.json is missing', async () => {
    const tmp = await mkdtemp(join(tmpdir(), 'enveasy-up-empty-'))
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`exit(${code})`)
    })
    try {
      await expect(runUp({ cwd: tmp })).rejects.toThrow('exit(1)')
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })

  it('skips env prompt step when all vars already in .env', async () => {
    const tmp = await makeTmpDir('fixture-full')
    vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      await writeFile(join(tmp, '.env'), 'DATABASE_URL=postgres\nSTRIPE_SECRET_KEY=sk_test\n')
      await runUp({ cwd: tmp })
      expect(vi.mocked(promptValue)).not.toHaveBeenCalled()
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })

  it('appends missing env vars to .env after inline prompts', async () => {
    const tmp = await makeTmpDir('fixture-full')
    vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      await runUp({ cwd: tmp })
      const env = await readFile(join(tmp, '.env'), 'utf8')
      expect(env).toContain('DATABASE_URL=test-value')
      expect(env).toContain('STRIPE_SECRET_KEY=test-value')
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })

  it('skips setup step when commands.setup not defined in config', async () => {
    const tmp = await makeTmpDir('fixture-full')
    vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      await writeFile(join(tmp, '.env'), 'DATABASE_URL=x\nSTRIPE_SECRET_KEY=x\n')
      await runUp({ cwd: tmp })
      const calls = vi.mocked(spawnCommand).mock.calls.map((c) => c[0])
      expect(calls.every((cmd) => !cmd.includes('migrate'))).toBe(true)
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })

  it('skips dev server step when commands.dev not defined in config', async () => {
    const tmp = await makeTmpDir('fixture-full')
    vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      await writeFile(
        join(tmp, 'enveasy.json'),
        JSON.stringify(
          {
            runtime: { node: '22.x' },
            packageManager: 'pnpm',
            env: [],
            commands: { install: 'pnpm install' },
            notes: [],
          },
          null,
          2,
        ) + '\n',
      )
      await runUp({ cwd: tmp })
      const calls = vi.mocked(spawnCommand).mock.calls.map((c) => c[0])
      expect(calls).toEqual(['pnpm install'])
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })
})
