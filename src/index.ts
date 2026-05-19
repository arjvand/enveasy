#!/usr/bin/env node
import { Command } from 'commander'
import { runInit } from './commands/init.js'
import { runDoctor } from './commands/doctor.js'

const program = new Command()

program
  .name('enveasy')
  .description('Get any Node.js project running locally with a single command')
  .version('0.1.0')

program
  .command('init')
  .description('Scan the project and generate enveasy.json')
  .option('-f, --force', 'overwrite existing enveasy.json without prompting')
  .action(async (opts: { force?: boolean }) => {
    await runInit({ force: opts.force })
  })

program
  .command('doctor')
  .description('Validate local environment against enveasy.json')
  .action(async () => {
    await runDoctor()
  })

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
})
