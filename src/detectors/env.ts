import { readFile } from 'fs/promises'
import { join } from 'path'

export type EnvResult = {
  keys: string[]
  source: '.env.example' | '.env' | null
}

function parseEnvKeys(content: string): string[] {
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.split('=')[0].trim())
    .filter(Boolean)
}

async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return null
  }
}

export async function detectEnv(cwd = process.cwd()): Promise<EnvResult> {
  const example = await readText(join(cwd, '.env.example'))
  if (example !== null) {
    return { keys: parseEnvKeys(example), source: '.env.example' }
  }

  const dotenv = await readText(join(cwd, '.env'))
  if (dotenv !== null) {
    return { keys: parseEnvKeys(dotenv), source: '.env' }
  }

  return { keys: [], source: null }
}
