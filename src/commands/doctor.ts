import { readFile, access } from 'fs/promises'
import { join } from 'path'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { header, ok, fail, warn, blank, summary } from '../output.js'
import type { EnvEasyConfig } from './init.js'

const execFileAsync = promisify(execFile)

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function commandExists(cmd: string): Promise<boolean> {
  try {
    const which = process.platform === 'win32' ? 'where' : 'which'
    await execFileAsync(which, [cmd])
    return true
  } catch {
    return false
  }
}

export function parseEnvKeys(content: string): Set<string> {
  return new Set(
    content
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => line.split('=')[0].trim())
      .filter(Boolean),
  )
}

export function detectVersionManager(): 'nvm' | 'fnm' | null {
  if (process.env['NVM_DIR']) return 'nvm'
  if (process.env['FNM_DIR'] || process.env['FNM_VERSION_FILE_STRATEGY']) return 'fnm'
  return null
}

export function semverMajor(version: string): string {
  return version.replace(/^v/, '').split('.')[0] ?? version
}

function parseVersionParts(v: string): [number, number, number] {
  const [major = 0, minor = 0, patch = 0] = v.replace(/^v/, '').split('.').map(Number)
  return [major, minor, patch]
}

function compareVersions(a: [number, number, number], b: [number, number, number]): number {
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0)
  }
  return 0
}

export function nodeVersionMatches(required: string, actual: string): boolean {
  const act = actual.replace(/^v/, '').trim()

  // >=X, >=X.Y.Z
  if (required.startsWith('>=')) {
    const req = parseVersionParts(required.slice(2).trim())
    const actParts = parseVersionParts(act)
    return compareVersions(actParts, req) >= 0
  }

  // ^X.Y.Z — compatible with X major
  if (required.startsWith('^')) {
    const req = parseVersionParts(required.slice(1).trim())
    const actParts = parseVersionParts(act)
    return actParts[0] === req[0] && compareVersions(actParts, req) >= 0
  }

  // ~X.Y.Z — compatible with X.Y minor
  if (required.startsWith('~')) {
    const req = parseVersionParts(required.slice(1).trim())
    const actParts = parseVersionParts(act)
    return actParts[0] === req[0] && actParts[1] === req[1] && compareVersions(actParts, req) >= 0
  }

  // X.x — major match
  const stripped = required.replace(/[^0-9.x]/g, '').trim()
  if (stripped.endsWith('.x')) {
    const reqMajor = stripped.replace('.x', '')
    return act.split('.')[0] === reqMajor
  }

  // Bare major: "18" → "18.x"
  if (/^\d+$/.test(stripped)) {
    return act.split('.')[0] === stripped
  }

  // Exact: X.Y.Z startsWith match
  return act.startsWith(stripped)
}

export async function runDoctor(options: { cwd?: string } = {}): Promise<void> {
  const cwd = options.cwd ?? process.cwd()
  const configPath = join(cwd, 'enveasy.json')

  header('doctor')

  if (!(await fileExists(configPath))) {
    console.log('  No enveasy.json found. Run enveasy init first.\n')
    process.exit(1)
  }

  let config: EnvEasyConfig
  try {
    const raw = await readFile(configPath, 'utf8')
    config = JSON.parse(raw) as EnvEasyConfig
  } catch {
    console.log('  enveasy.json is invalid JSON. Run enveasy init to regenerate.\n')
    process.exit(1)
  }

  let issues = 0

  // Node version check
  console.log('  Node version')
  const requiredNode = config.runtime.node
  const actualNode = process.version
  if (nodeVersionMatches(requiredNode, actualNode)) {
    ok(`requires ${requiredNode}, found ${actualNode}`)
  } else {
    fail(`requires ${requiredNode}, found ${actualNode}`)
    const vm = detectVersionManager()
    const isRange = /^[>=^~]/.test(requiredNode)
    const major = isRange ? semverMajor(requiredNode.replace(/^[>=^~]+/, '')) : semverMajor(requiredNode)
    if (vm === 'nvm' && !isRange) {
      console.log(`     → run: nvm use ${major}`)
    } else if (vm === 'fnm' && !isRange) {
      console.log(`     → run: fnm use ${major}`)
    } else {
      console.log(`     → install Node ${requiredNode}: https://nodejs.org`)
    }
    issues++
  }

  blank()

  // Conflicting lockfiles check
  const lockfiles = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml']
  const presentLockfiles = await Promise.all(lockfiles.map((lf) => fileExists(join(cwd, lf))))
  const lockfileCount = presentLockfiles.filter(Boolean).length
  if (lockfileCount > 1) {
    console.log('  Lockfiles')
    warn('lockfiles', 'multiple found', `remove all but ${config.packageManager}'s lockfile`)
    blank()
  }

  // Package manager check
  console.log('  Package manager')
  const pm = config.packageManager
  const pmFound = await commandExists(pm)
  if (pmFound) {
    ok(`${pm} found`)
  } else {
    fail(`${pm} not found on PATH`)
    const pmHints: Record<string, string> = {
      npm: 'install Node.js from nodejs.org (npm is included)',
      yarn: 'install with: corepack enable yarn',
      pnpm: 'install with: corepack enable pnpm',
    }
    const hint = pmHints[pm] ?? `install ${pm}`
    console.log('     → ' + hint)
    issues++
  }

  blank()

  // Env var check
  console.log('  Environment variables')
  const requiredKeys = config.env ?? []
  if (requiredKeys.length === 0) {
    ok('no env vars required')
  } else {
    const dotenvPath = join(cwd, '.env')
    let presentKeys: Set<string> = new Set()
    if (await fileExists(dotenvPath)) {
      const content = await readFile(dotenvPath, 'utf8')
      presentKeys = parseEnvKeys(content)
    }

    for (const key of requiredKeys) {
      if (presentKeys.has(key)) {
        ok(key, undefined, 'present')
      } else {
        fail(key, undefined, 'missing from .env')
        issues++
      }
    }
  }

  // Project info check
  const hasProjectInfo =
    config.typescript != null ||
    config.buildTool != null ||
    config.testFramework != null ||
    config.database != null

  if (hasProjectInfo) {
    blank()
    console.log('  Project')

    if (config.typescript === true) {
      const tsconfigExists = await fileExists(join(cwd, 'tsconfig.json'))
      if (tsconfigExists) {
        ok('typescript', 'yes')
      } else {
        warn('typescript', 'tsconfig.json missing')
      }
    }

    if (config.buildTool != null) {
      ok('buildTool', config.buildTool)
    }

    if (config.testFramework != null) {
      ok('testFramework', config.testFramework)
    }

    if (config.database != null) {
      ok('database', config.database)
    }
  }

  if (issues === 0) {
    summary('All checks passed.')
  } else {
    summary(`${issues} issue${issues !== 1 ? 's' : ''} found.`)
    process.exit(1)
  }
}
