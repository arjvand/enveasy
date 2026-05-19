import { access, readFile } from 'fs/promises'
import { join } from 'path'

export type DatabaseResult = {
  value: 'prisma' | 'drizzle' | 'sequelize' | null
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

export async function detectDatabase(cwd = process.cwd()): Promise<DatabaseResult> {
  // Check for Prisma schema file
  if (await exists(join(cwd, 'prisma', 'schema.prisma'))) {
    return { value: 'prisma', source: 'config-file' }
  }

  // Check for Drizzle config files
  if (await exists(join(cwd, 'drizzle.config.ts'))) {
    return { value: 'drizzle', source: 'config-file' }
  }
  if (await exists(join(cwd, 'drizzle.config.js'))) {
    return { value: 'drizzle', source: 'config-file' }
  }
  if (await exists(join(cwd, 'drizzle.config.mts'))) {
    return { value: 'drizzle', source: 'config-file' }
  }
  if (await exists(join(cwd, 'drizzle.config.mjs'))) {
    return { value: 'drizzle', source: 'config-file' }
  }

  // Fall back to package.json dependencies and devDependencies
  const pkgText = await readText(join(cwd, 'package.json'))
  if (pkgText) {
    try {
      const pkg = JSON.parse(pkgText) as {
        dependencies?: Record<string, string>
        devDependencies?: Record<string, string>
      }

      const allDeps = {
        ...pkg.dependencies,
        ...pkg.devDependencies,
      }

      if ('@prisma/client' in allDeps || 'prisma' in allDeps) {
        return { value: 'prisma', source: 'package.json' }
      }
      if ('drizzle-orm' in allDeps) {
        return { value: 'drizzle', source: 'package.json' }
      }
      if ('sequelize' in allDeps) {
        return { value: 'sequelize', source: 'package.json' }
      }
    } catch {
      // malformed package.json — fall through
    }
  }

  return { value: null, source: null }
}
