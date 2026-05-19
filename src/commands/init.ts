import { writeFile, access, readFile } from 'fs/promises'
import { join } from 'path'
import * as readline from 'readline'
import { detectNode } from '../detectors/node.js'
import { detectPackageManager } from '../detectors/packageManager.js'
import { detectEnv } from '../detectors/env.js'
import { detectTypeScript } from '../detectors/typescript.js'
import { detectBuildTool } from '../detectors/buildTool.js'
import { detectTestFramework } from '../detectors/testFramework.js'
import { detectDatabase } from '../detectors/database.js'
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
  typescript?: boolean
  buildTool?: string
  testFramework?: string
  database?: string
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

  const [nodeResult, pmResult, envResult, tsResult, buildToolResult, testFrameworkResult, databaseResult] = await Promise.all([
    detectNode(cwd),
    detectPackageManager(cwd),
    detectEnv(cwd),
    detectTypeScript(cwd),
    detectBuildTool(cwd),
    detectTestFramework(cwd),
    detectDatabase(cwd),
  ])

  const nodeVersion = nodeResult?.value ?? 'lts'
  const pm = pmResult.value

  const setupCommand = databaseResult.value === 'prisma'
    ? `${pm} prisma migrate dev`
    : databaseResult.value === 'drizzle'
      ? `${pm} drizzle-kit migrate`
      : undefined

  const config: EnvEasyConfig = {
    runtime: { node: nodeVersion },
    packageManager: pm,
    env: envResult.keys,
    commands: {
      install: installCommand(pm),
      ...(setupCommand ? { setup: setupCommand } : {}),
      dev: devCommand(pm),
    },
    notes: [],
    ...(tsResult.value ? { typescript: true } : {}),
    ...(buildToolResult.value ? { buildTool: buildToolResult.value } : {}),
    ...(testFrameworkResult.value ? { testFramework: testFrameworkResult.value } : {}),
    ...(databaseResult.value ? { database: databaseResult.value } : {}),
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

  if (tsResult.value) {
    ok('typescript', 'yes', '[tsconfig.json]')
  }

  if (buildToolResult.value) {
    const buildToolNote = buildToolResult.source === 'config-file'
      ? `[config-file]`
      : '[package.json]'
    if (buildToolResult.source === 'config-file') {
      ok('buildTool', buildToolResult.value, buildToolNote)
    } else {
      info('buildTool', buildToolResult.value, buildToolNote)
    }
  }

  if (testFrameworkResult.value) {
    const testNote = testFrameworkResult.source === 'config-file'
      ? `[config-file]`
      : '[package.json]'
    if (testFrameworkResult.source === 'config-file') {
      ok('testFramework', testFrameworkResult.value, testNote)
    } else {
      info('testFramework', testFrameworkResult.value, testNote)
    }
  }

  if (databaseResult.value) {
    const dbNote = databaseResult.source === 'config-file'
      ? `[config-file]`
      : '[package.json]'
    if (databaseResult.source === 'config-file') {
      ok('database', databaseResult.value, dbNote)
    } else {
      info('database', databaseResult.value, dbNote)
    }
  }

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
