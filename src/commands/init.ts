import { writeFile, access, readFile } from 'fs/promises'
import { join } from 'path'
import * as readline from 'readline'
import { detectNode } from '../detectors/node.js'
import { detectPackageManager } from '../detectors/packageManager.js'
import { detectEnv } from '../detectors/env.js'
import { header, ok, info, summary } from '../output.js'

export type EnvEasyConfig = {
  runtime: { node: string }
  packageManager: string
  env: string[]
  commands: {
    install: string
    setup?: string
    dev?: string
    test?: string
  }
  notes: string[]
}

function installCommand(pm: string): string {
  return `${pm} install`
}

function devCommand(pm: string): string {
  return `${pm} run dev`
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function confirm(question: string): Promise<boolean> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close()
      resolve(answer.toLowerCase() === 'y')
    })
  })
}

export async function runInit(options: { force?: boolean; cwd?: string } = {}): Promise<void> {
  const cwd = options.cwd ?? process.cwd()
  const configPath = join(cwd, 'enveasy.json')

  header('init')

  const [nodeResult, pmResult, envResult] = await Promise.all([
    detectNode(cwd),
    detectPackageManager(cwd),
    detectEnv(cwd),
  ])

  const nodeVersion = nodeResult?.value ?? 'lts'
  const pm = pmResult.value

  const config: EnvEasyConfig = {
    runtime: { node: nodeVersion },
    packageManager: pm,
    env: envResult.keys,
    commands: {
      install: installCommand(pm),
      dev: devCommand(pm),
    },
    notes: [],
  }

  if (nodeResult) {
    ok('runtime.node', nodeVersion, `[from ${nodeResult.source}]`)
  } else {
    info('runtime.node', nodeVersion, '[default — no node version file found]')
  }

  ok(
    'packageManager',
    pm,
    pmResult.source === 'lockfile' ? `[from lockfile]` : '[default]',
  )

  if (envResult.source) {
    ok(
      'env',
      `${envResult.keys.length} var${envResult.keys.length !== 1 ? 's' : ''}`,
      `[from ${envResult.source}]`,
    )
  } else {
    info('env', '0 vars', '[no .env.example or .env found]')
  }

  info('commands.install', config.commands.install, '[inferred]')
  info('commands.dev', config.commands.dev ?? '', '[inferred]')

  if (await fileExists(configPath)) {
    if (!options.force) {
      const existing = await readFile(configPath, 'utf8')
      console.log('\n  enveasy.json already exists:')
      console.log(existing.split('\n').map((l) => `    ${l}`).join('\n'))
      const confirmed = await confirm('\n  Overwrite? [y/N] ')
      if (!confirmed) {
        summary('Aborted — enveasy.json unchanged.')
        return
      }
    }
  }

  await writeFile(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8')
  summary('Wrote enveasy.json')
}
