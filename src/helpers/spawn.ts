import { spawn } from 'child_process'

export async function spawnCommand(command: string, cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, [], { stdio: 'inherit', shell: true, cwd })
    child.on('close', (code, signal) => {
      if (code === 0 || signal === 'SIGINT' || signal === 'SIGTERM') resolve()
      else {
        const reason = signal ? `signal ${signal}` : `code ${code ?? '?'}`
        reject(new Error(`Command exited with ${reason}`))
      }
    })
    child.on('error', reject)
  })
}
