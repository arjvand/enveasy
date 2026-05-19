import { spawn } from 'child_process'

export async function spawnCommand(command: string, cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, [], { stdio: 'inherit', shell: true, cwd })
    child.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`Command exited with code ${code ?? '?'}`))
    })
    child.on('error', reject)
  })
}
