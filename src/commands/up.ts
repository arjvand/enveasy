import { readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import type { EnvEasyConfig } from './init.js'
import {
  parseEnvKeys,
  nodeVersionMatches,
  detectVersionManager,
  semverMajor,
} from './doctor.js'
import { header, ok, fail, warn, info, indent, blank, phase, summary } from '../output.js'
import { spawnCommand } from '../helpers/spawn.js'
import { confirm, promptValue } from '../helpers/prompt.js'

interface Step {
  label: string
  description: string
  shouldSkip?: () => boolean
  run: () => Promise<void>
}

async function loadConfig(cwd: string): Promise<EnvEasyConfig> {
  const configPath = join(cwd, 'enveasy.json')
  try {
    const raw = await readFile(configPath, 'utf8')
    return JSON.parse(raw) as EnvEasyConfig
  } catch {
    fail('enveasy.json not found or invalid')
    indent('Fix: run enveasy init')
    process.exit(1)
  }
}

async function readPresentEnvKeys(cwd: string): Promise<Set<string>> {
  try {
    const content = await readFile(join(cwd, '.env'), 'utf8')
    return parseEnvKeys(content)
  } catch {
    return new Set()
  }
}

async function appendToEnv(cwd: string, entries: [string, string][]): Promise<void> {
  const envPath = join(cwd, '.env')
  const lines = entries.map(([k, v]) => `${k}=${v.replace(/[\r\n]+/g, '')}`).join('\n')
  try {
    const existing = await readFile(envPath, 'utf8')
    await writeFile(envPath, existing.trimEnd() + '\n' + lines + '\n', 'utf8')
  } catch {
    await writeFile(envPath, lines + '\n', 'utf8')
  }
}

export async function runUp(options: { cwd?: string } = {}): Promise<void> {
  const cwd = options.cwd ?? process.cwd()

  header('up')

  const config = await loadConfig(cwd)

  // Pre-scan state for preview
  const requiredNode = config.runtime.node
  const actualNode = process.version
  const nodeOk = nodeVersionMatches(requiredNode, actualNode)

  const requiredEnv = config.env ?? []
  const presentKeys = await readPresentEnvKeys(cwd)
  const missingEnv = requiredEnv.filter((k) => !presentKeys.has(k))

  // Build step list
  const steps: Step[] = []

  steps.push({
    label: 'Check Node version',
    description: nodeOk
      ? `${requiredNode} ✓`
      : `required ${requiredNode}, running ${actualNode} (warn only)`,
    run: async () => {
      if (!nodeOk) {
        warn('Node version mismatch')
        indent(`Required: ${requiredNode}`)
        indent(`Running:  ${actualNode}`)
        const vm = detectVersionManager()
        const major = semverMajor(requiredNode.replace(/^[>=^~]+/, ''))
        if (vm === 'nvm') {
          indent(`Fix:      nvm use ${major}`)
        } else if (vm === 'fnm') {
          indent(`Fix:      fnm use ${major}`)
        } else {
          indent(`Fix:      download Node ${requiredNode} from https://nodejs.org`)
        }
      } else {
        ok('Node version', actualNode)
      }
    },
  })

  if (config.commands.install) {
    steps.push({
      label: 'Install dependencies',
      description: config.commands.install,
      run: async () => {
        await spawnCommand(config.commands.install, cwd)
      },
    })
  }

  if (requiredEnv.length > 0) {
    steps.push({
      label: 'Prompt env vars',
      description:
        missingEnv.length > 0
          ? `${missingEnv.length} missing: ${missingEnv.join(', ')}`
          : 'all vars present',
      shouldSkip: () => missingEnv.length === 0,
      run: async () => {
        const entries: [string, string][] = []
        for (const key of missingEnv) {
          const value = await promptValue(key)
          entries.push([key, value])
        }
        await appendToEnv(cwd, entries)
      },
    })
  }

  if (config.commands.setup) {
    steps.push({
      label: 'Run setup',
      description: config.commands.setup,
      run: async () => {
        await spawnCommand(config.commands.setup!, cwd)
      },
    })
  }

  if (config.commands.dev) {
    steps.push({
      label: 'Start dev server',
      description: config.commands.dev,
      run: async () => {
        await spawnCommand(config.commands.dev!, cwd)
      },
    })
  }

  // Preview
  blank()
  console.log('  What will happen:')
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!
    const skip = step.shouldSkip?.() ?? false
    const marker = skip ? '–' : '→'
    const num = String(i + 1).padStart(2)
    console.log(`    ${num}  ${marker}  ${step.label.padEnd(24)} ${step.description}`)
  }
  blank()

  const proceed = await confirm('  Proceed? [Y/n] ')
  if (proceed === false) {
    summary('Aborted.')
    return
  }

  // Execute
  for (const step of steps) {
    if (step.shouldSkip?.()) {
      info(step.label, 'skipped')
      continue
    }
    phase(step.label)
    try {
      await step.run()
    } catch {
      blank()
      fail(step.label, 'failed')
      indent(`Command: ${step.description}`)
      indent(`Fix:     Check output above, then re-run: enveasy up`)
      process.exit(1)
    }
  }

  summary('Done! Your project is running.')
}
