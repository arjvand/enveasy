import { access } from 'fs/promises'
import { join } from 'path'

export type PmResult = {
  value: 'npm' | 'yarn' | 'pnpm'
  source: 'lockfile' | 'default'
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

export async function detectPackageManager(cwd = process.cwd()): Promise<PmResult> {
  if (await exists(join(cwd, 'pnpm-lock.yaml'))) {
    return { value: 'pnpm', source: 'lockfile' }
  }
  if (await exists(join(cwd, 'yarn.lock'))) {
    return { value: 'yarn', source: 'lockfile' }
  }
  if (await exists(join(cwd, 'package-lock.json'))) {
    return { value: 'npm', source: 'lockfile' }
  }
  return { value: 'npm', source: 'default' }
}
