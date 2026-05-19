import { access, readFile } from 'fs/promises'
import { join } from 'path'

export type TestFrameworkResult = {
  value: 'vitest' | 'jest' | 'mocha' | null
  source: 'config-file' | 'package.json' | null
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return null
  }
}

export async function detectTestFramework(cwd = process.cwd()): Promise<TestFrameworkResult> {
  // Check for vitest config files
  if (await exists(join(cwd, 'vitest.config.ts'))) {
    return { value: 'vitest', source: 'config-file' }
  }
  if (await exists(join(cwd, 'vitest.config.js'))) {
    return { value: 'vitest', source: 'config-file' }
  }
  if (await exists(join(cwd, 'vitest.config.mts'))) {
    return { value: 'vitest', source: 'config-file' }
  }
  if (await exists(join(cwd, 'vitest.config.mjs'))) {
    return { value: 'vitest', source: 'config-file' }
  }

  // Check for jest config files
  if (await exists(join(cwd, 'jest.config.ts'))) {
    return { value: 'jest', source: 'config-file' }
  }
  if (await exists(join(cwd, 'jest.config.js'))) {
    return { value: 'jest', source: 'config-file' }
  }
  if (await exists(join(cwd, 'jest.config.mts'))) {
    return { value: 'jest', source: 'config-file' }
  }
  if (await exists(join(cwd, 'jest.config.mjs'))) {
    return { value: 'jest', source: 'config-file' }
  }
  if (await exists(join(cwd, 'jest.config.cjs'))) {
    return { value: 'jest', source: 'config-file' }
  }

  // Check for mocha config files
  if (await exists(join(cwd, '.mocharc.js'))) {
    return { value: 'mocha', source: 'config-file' }
  }
  if (await exists(join(cwd, '.mocharc.yml'))) {
    return { value: 'mocha', source: 'config-file' }
  }
  if (await exists(join(cwd, '.mocharc.yaml'))) {
    return { value: 'mocha', source: 'config-file' }
  }
  if (await exists(join(cwd, '.mocharc.json'))) {
    return { value: 'mocha', source: 'config-file' }
  }
  if (await exists(join(cwd, '.mocharc.cjs'))) {
    return { value: 'mocha', source: 'config-file' }
  }

  // Fall back to package.json devDependencies
  const pkgText = await readText(join(cwd, 'package.json'))
  if (pkgText) {
    try {
      const pkg = JSON.parse(pkgText) as {
        devDependencies?: Record<string, string>
      }
      if (pkg.devDependencies) {
        if ('vitest' in pkg.devDependencies) {
          return { value: 'vitest', source: 'package.json' }
        }
        if ('jest' in pkg.devDependencies) {
          return { value: 'jest', source: 'package.json' }
        }
        if ('mocha' in pkg.devDependencies) {
          return { value: 'mocha', source: 'package.json' }
        }
      }
    } catch {
      // malformed package.json — fall through
    }
  }

  return { value: null, source: null }
}
