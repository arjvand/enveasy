import { readFile } from 'fs/promises'
import { join } from 'path'

export type NodeResult = {
  value: string
  source: 'package.json' | '.nvmrc' | '.node-version'
} | null

function normalizeVersion(raw: string): string {
  return raw
    .trim()
    .replace(/^v/, '')
    .replace(/^(\d+)\.\d+\.\d+$/, '$1.x')
    .replace(/^(\d+)$/, '$1.x')
}

async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return null
  }
}

export async function detectNode(cwd = process.cwd()): Promise<NodeResult> {
  const pkgText = await readText(join(cwd, 'package.json'))
  if (pkgText) {
    try {
      const pkg = JSON.parse(pkgText) as { engines?: { node?: string } }
      if (pkg.engines?.node) {
        return { value: pkg.engines.node.trim(), source: 'package.json' }
      }
    } catch {
      // malformed package.json — fall through
    }
  }

  const nvmrc = await readText(join(cwd, '.nvmrc'))
  if (nvmrc) {
    return { value: normalizeVersion(nvmrc), source: '.nvmrc' }
  }

  const nodeVersion = await readText(join(cwd, '.node-version'))
  if (nodeVersion) {
    return { value: normalizeVersion(nodeVersion), source: '.node-version' }
  }

  return null
}
