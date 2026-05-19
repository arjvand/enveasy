const isTTY = process.stdout.isTTY === true

const c = {
  green: (s: string) => (isTTY ? `\x1b[32m${s}\x1b[0m` : s),
  red: (s: string) => (isTTY ? `\x1b[31m${s}\x1b[0m` : s),
  yellow: (s: string) => (isTTY ? `\x1b[33m${s}\x1b[0m` : s),
  dim: (s: string) => (isTTY ? `\x1b[2m${s}\x1b[0m` : s),
  bold: (s: string) => (isTTY ? `\x1b[1m${s}\x1b[0m` : s),
}

function row(symbol: string, label: string, value?: string, note?: string): void {
  const val = value ? `  ${value}` : ''
  const n = note ? `  ${c.dim(note)}` : ''
  console.log(`  ${symbol}  ${label}${val}${n}`)
}

export function header(title: string): void {
  console.log(`\n${c.bold(`EnvEasy › ${title}`)}\n`)
}

export function ok(label: string, value?: string, note?: string): void {
  row(c.green('✓'), label, value, note)
}

export function fail(label: string, value?: string, note?: string): void {
  row(c.red('✗'), label, value, note)
}

export function warn(label: string, value?: string, note?: string): void {
  row(c.yellow('⚠'), label, value, note)
}

export function info(label: string, value?: string, note?: string): void {
  row(c.dim('~'), label, value, note)
}

export function indent(message: string): void {
  console.log(`     ${message}`)
}

export function blank(): void {
  console.log('')
}

export function summary(message: string): void {
  console.log(`\n  ${message}\n`)
}

export function phase(label: string): void {
  blank()
  console.log(c.bold(`  ── ${label}`))
}
