import { describe, it, expect } from 'vitest'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { detectNode } from '../../src/detectors/node.js'

const fixtures = join(fileURLToPath(import.meta.url), '../../fixtures')

describe('detectNode', () => {
  it('reads engines.node from package.json', async () => {
    const result = await detectNode(join(fixtures, 'fixture-pnpm'))
    expect(result).toEqual({ value: '22.x', source: 'package.json' })
  })

  it('reads .nvmrc and normalizes version', async () => {
    const result = await detectNode(join(fixtures, 'fixture-yarn'))
    expect(result).toEqual({ value: '20.x', source: '.nvmrc' })
  })

  it('reads .node-version and normalizes bare major', async () => {
    const result = await detectNode(join(fixtures, 'fixture-npm'))
    expect(result).toEqual({ value: '18.x', source: '.node-version' })
  })

  it('returns null when no node version file found', async () => {
    const result = await detectNode(join(fixtures, 'fixture-minimal'))
    expect(result).toBeNull()
  })
})
