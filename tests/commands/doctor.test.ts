import { describe, it, expect, vi, afterEach } from 'vitest'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { writeFile, rm, mkdtemp, cp } from 'fs/promises'
import { tmpdir } from 'os'
import { runDoctor } from '../../src/commands/doctor.js'
import type { EnvEasyConfig } from '../../src/commands/init.js'

// Allow tests to make execFile fail by setting this to true
let _failExecFile = false

vi.mock('child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('child_process')>()
  return {
    ...actual,
    execFile: (...args: any[]) => {
      if (_failExecFile) {
        const cb = args[args.length - 1]
        if (typeof cb === 'function') cb(new Error('not found'))
        return {} as any
      }
      return (actual.execFile as any)(...args)
    },
  }
})

const fixtures = join(fileURLToPath(import.meta.url), '../../fixtures')

afterEach(() => {
  vi.restoreAllMocks()
})

async function makeTmpDir(fixture: string): Promise<string> {
  const tmp = await mkdtemp(join(tmpdir(), 'enveasy-doctor-'))
  await cp(join(fixtures, fixture), tmp, { recursive: true })
  return tmp
}

async function writeConfig(dir: string, config: EnvEasyConfig): Promise<void> {
  await writeFile(join(dir, 'enveasy.json'), JSON.stringify(config, null, 2), 'utf8')
}

describe('runDoctor', () => {
  it('exits 1 when enveasy.json is missing', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => { throw new Error('exit') })

    await expect(runDoctor({ cwd: join(fixtures, 'fixture-minimal') })).rejects.toThrow('exit')
    expect(exitSpy).toHaveBeenCalledWith(1)
  })

  it('reports missing env vars and exits 1', async () => {
    const tmp = await makeTmpDir('fixture-pnpm')
    try {
      const config: EnvEasyConfig = {
        runtime: { node: process.version.replace('v', '') },
        packageManager: 'npm',
        env: ['MISSING_VAR'],
        commands: { install: 'npm install' },
        notes: [],
      }
      await writeConfig(tmp, config)

      const logs: string[] = []
      vi.spyOn(console, 'log').mockImplementation((...args) => { logs.push(args.join(' ')) })
      const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => { throw new Error('exit') })

      await expect(runDoctor({ cwd: tmp })).rejects.toThrow('exit')
      expect(exitSpy).toHaveBeenCalledWith(1)
      expect(logs.some((l) => l.includes('MISSING_VAR'))).toBe(true)
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })

  it('passes all checks when env vars are present and node matches', async () => {
    const tmp = await makeTmpDir('fixture-pnpm')
    try {
      const currentNode = process.version.replace('v', '')
      const majorX = `${currentNode.split('.')[0]}.x`
      const config: EnvEasyConfig = {
        runtime: { node: majorX },
        packageManager: 'npm',
        env: ['DATABASE_URL'],
        commands: { install: 'npm install' },
        notes: [],
      }
      await writeConfig(tmp, config)
      await writeFile(join(tmp, '.env'), 'DATABASE_URL=postgres://localhost/db\n', 'utf8')

      const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => { throw new Error('exit') })
      vi.spyOn(console, 'log').mockImplementation(() => {})

      await runDoctor({ cwd: tmp })
      expect(exitSpy).not.toHaveBeenCalled()
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })

  it('shows install hint when package manager binary is missing', async () => {
    const tmp = await makeTmpDir('fixture-pnpm')
    _failExecFile = true
    try {
      const currentNode = process.version.replace('v', '')
      const majorX = `${currentNode.split('.')[0]}.x`
      const config: EnvEasyConfig = {
        runtime: { node: majorX },
        packageManager: 'pnpm',
        env: [],
        commands: { install: 'pnpm install' },
        notes: [],
      }
      await writeConfig(tmp, config)

      const logs: string[] = []
      vi.spyOn(console, 'log').mockImplementation((...args) => { logs.push(args.join(' ')) })
      vi.spyOn(process, 'exit').mockImplementation(() => { throw new Error('exit') })

      await expect(runDoctor({ cwd: tmp })).rejects.toThrow('exit')
      expect(logs.some((l) => l.includes('corepack enable pnpm'))).toBe(true)
    } finally {
      _failExecFile = false
      await rm(tmp, { recursive: true, force: true })
    }
  })

  it('warns about conflicting lockfiles', async () => {
    const tmp = await makeTmpDir('fixture-conflict-lockfiles')
    try {
      const logs: string[] = []
      vi.spyOn(console, 'log').mockImplementation((...args) => { logs.push(args.join(' ')) })
      vi.spyOn(process, 'exit').mockImplementation(() => { throw new Error('exit') })

      // doctor may exit 1 if npm binary is not found; we catch either outcome
      await runDoctor({ cwd: tmp }).catch(() => {})

      expect(logs.some((l) => l.includes('multiple found'))).toBe(true)
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  })
})
