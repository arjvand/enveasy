import { access, readFile } from 'fs/promises'
import { join } from 'path'

export type BuildToolResult = {
  value: 'vite' | 'webpack' | 'next' | null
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

export async function detectBuildTool(cwd = process.cwd()): Promise<BuildToolResult> {
  // Check for vite config files
  if (await exists(join(cwd, 'vite.config.ts'))) {
    return { value: 'vite', source: 'config-file' }
  }
  if (await exists(join(cwd, 'vite.config.js'))) {
    return { value: 'vite', source: 'config-file' }
  }
  if (await exists(join(cwd, 'vite.config.mjs'))) {
    return { value: 'vite', source: 'config-file' }
  }

  // Check for webpack config files
  if (await exists(join(cwd, 'webpack.config.js'))) {
    return { value: 'webpack', source: 'config-file' }
  }
  if (await exists(join(cwd, 'webpack.config.ts'))) {
    return { value: 'webpack', source: 'config-file' }
  }

  // Check for next config files
  if (await exists(join(cwd, 'next.config.js'))) {
    return { value: 'next', source: 'config-file' }
  }
  if (await exists(join(cwd, 'next.config.ts'))) {
    return { value: 'next', source: 'config-file' }
  }
  if (await exists(join(cwd, 'next.config.mjs'))) {
    return { value: 'next', source: 'config-file' }
  }

  // Fall back to package.json devDependencies
  const pkgText = await readText(join(cwd, 'package.json'))
  if (pkgText) {
    try {
      const pkg = JSON.parse(pkgText) as {
        devDependencies?: Record<string, string>
      }
      if (pkg.devDependencies) {
        if ('vite' in pkg.devDependencies) {
          return { value: 'vite', source: 'package.json' }
        }
        if ('webpack' in pkg.devDependencies) {
          return { value: 'webpack', source: 'package.json' }
        }
        if ('next' in pkg.devDependencies) {
          return { value: 'next', source: 'package.json' }
        }
      }
    } catch {
      // malformed package.json — fall through
    }
  }

  return { value: null, source: null }
}
