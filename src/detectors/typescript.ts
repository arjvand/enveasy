import { access } from 'fs/promises'
import { join } from 'path'

export type TypeScriptResult = {
  value: boolean
  source: 'tsconfig.json' | null
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

export async function detectTypeScript(cwd = process.cwd()): Promise<TypeScriptResult> {
  if (await exists(join(cwd, 'tsconfig.json'))) {
    return { value: true, source: 'tsconfig.json' }
  }
  return { value: false, source: null }
}
